import { AuditAction } from "@/generated/prisma/client";
import { requireUser } from "@/lib/auth";
import { isOwnerAdmin, writeAuditLog } from "@/lib/finance";
import { apiError, apiOk, handleRouteError, readJson } from "@/lib/http";
import { prisma } from "@/lib/prisma";
import { userUpdateSchema } from "@/lib/validation";
import bcrypt from "bcryptjs";

type RouteContext = { params: Promise<{ id: string }> };

export async function PATCH(request: Request, context: RouteContext) {
  try {
    const actor = await requireUser("settings:write");
    if (!isOwnerAdmin(actor)) {
      return apiError("Only owner/admin users can manage user access", 403);
    }

    const { id } = await context.params;
    const input = await readJson(request, userUpdateSchema);
    const before = await prisma.user.findFirst({
      where: { id, companyId: actor.companyId },
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        isActive: true,
        lastLoginAt: true,
        createdAt: true,
        updatedAt: true,
      },
    });

    if (!before) {
      throw new Error("NOT_FOUND");
    }

    const data: {
      name?: string;
      role?: typeof input.role;
      isActive?: boolean;
      passwordHash?: string;
    } = {};

    if (input.name !== undefined) data.name = input.name.trim();
    if (input.role !== undefined) data.role = input.role;
    if (input.isActive !== undefined) data.isActive = input.isActive;
    if (input.password !== undefined) data.passwordHash = await bcrypt.hash(input.password, 12);

    const updated = await prisma.user.update({
      where: { id },
      data,
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        isActive: true,
        lastLoginAt: true,
        createdAt: true,
        updatedAt: true,
      },
    });

    await writeAuditLog({
      user: actor,
      action: AuditAction.UPDATE,
      entityType: "User",
      entityId: updated.id,
      before,
      after: { ...updated, passwordReset: input.password !== undefined },
      request,
    });

    return apiOk({ user: updated });
  } catch (error) {
    return handleRouteError(error);
  }
}
