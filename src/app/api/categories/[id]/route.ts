import { AuditAction } from "@/generated/prisma/client";
import { requireUser } from "@/lib/auth";
import { writeAuditLog } from "@/lib/finance";
import { apiOk, handleRouteError, readJson } from "@/lib/http";
import { prisma } from "@/lib/prisma";
import { categorySchema } from "@/lib/validation";

type RouteContext = { params: Promise<{ id: string }> };

export async function PATCH(request: Request, context: RouteContext) {
  try {
    const user = await requireUser("settings:write");
    const { id } = await context.params;
    const before = await prisma.category.findFirst({ where: { id, companyId: user.companyId } });
    if (!before) throw new Error("NOT_FOUND");
    const input = await readJson(request, categorySchema.partial());
    const category = await prisma.category.update({ where: { id }, data: input });
    await writeAuditLog({ user, action: AuditAction.UPDATE, entityType: "Category", entityId: id, before, after: category, request });
    return apiOk({ category });
  } catch (error) {
    return handleRouteError(error);
  }
}

export async function DELETE(request: Request, context: RouteContext) {
  try {
    const user = await requireUser("settings:write");
    const { id } = await context.params;
    const before = await prisma.category.findFirst({ where: { id, companyId: user.companyId } });
    if (!before) throw new Error("NOT_FOUND");
    const category = await prisma.category.update({ where: { id }, data: { isActive: false } });
    await writeAuditLog({ user, action: AuditAction.DELETE, entityType: "Category", entityId: id, before, after: category, request });
    return apiOk({ category });
  } catch (error) {
    return handleRouteError(error);
  }
}
