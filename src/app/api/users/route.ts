import { AuditAction } from "@/generated/prisma/client";
import { requireUser } from "@/lib/auth";
import { isOwnerAdmin, writeAuditLog } from "@/lib/finance";
import { apiError, apiOk, handleRouteError, readJson } from "@/lib/http";
import { prisma } from "@/lib/prisma";
import { userCreateSchema } from "@/lib/validation";
import bcrypt from "bcryptjs";

export async function GET() {
  try {
    const user = await requireUser("settings:write");
    if (!isOwnerAdmin(user)) {
      return apiError("Only owner/admin users can manage user access", 403);
    }

    const users = await prisma.user.findMany({
      where: { companyId: user.companyId },
      orderBy: [{ role: "asc" }, { createdAt: "asc" }],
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

    return apiOk({ items: users });
  } catch (error) {
    return handleRouteError(error);
  }
}

export async function POST(request: Request) {
  try {
    const actor = await requireUser("settings:write");
    if (!isOwnerAdmin(actor)) {
      return apiError("Only owner/admin users can manage user access", 403);
    }

    const input = await readJson(request, userCreateSchema);
    const email = input.email.trim().toLowerCase();
    const existing = await prisma.user.findUnique({ where: { email } });
    if (existing) {
      return apiError("A user with that email already exists", 409);
    }

    const passwordHash = await bcrypt.hash(input.password, 12);
    const created = await prisma.user.create({
      data: {
        companyId: actor.companyId,
        name: input.name.trim(),
        email,
        passwordHash,
        role: input.role,
      },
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
      action: AuditAction.CREATE,
      entityType: "User",
      entityId: created.id,
      after: { ...created, passwordSet: true },
      request,
    });

    return apiOk({ user: created }, { status: 201 });
  } catch (error) {
    return handleRouteError(error);
  }
}
