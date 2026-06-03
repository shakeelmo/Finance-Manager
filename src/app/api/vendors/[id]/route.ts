import { AuditAction } from "@/generated/prisma/client";
import { requireUser } from "@/lib/auth";
import { writeAuditLog } from "@/lib/finance";
import { apiOk, handleRouteError, readJson } from "@/lib/http";
import { prisma } from "@/lib/prisma";
import { vendorSchema } from "@/lib/validation";

type RouteContext = { params: Promise<{ id: string }> };

export async function GET(_: Request, context: RouteContext) {
  try {
    const user = await requireUser("finance:read");
    const { id } = await context.params;
    const vendor = await prisma.vendor.findFirst({ where: { id, companyId: user.companyId } });
    if (!vendor) throw new Error("NOT_FOUND");
    return apiOk({ vendor });
  } catch (error) {
    return handleRouteError(error);
  }
}

export async function PATCH(request: Request, context: RouteContext) {
  try {
    const user = await requireUser("finance:update");
    const { id } = await context.params;
    const before = await prisma.vendor.findFirst({ where: { id, companyId: user.companyId } });
    if (!before) throw new Error("NOT_FOUND");
    const input = await readJson(request, vendorSchema.partial());
    const vendor = await prisma.vendor.update({ where: { id }, data: input });
    await writeAuditLog({ user, action: AuditAction.UPDATE, entityType: "Vendor", entityId: id, before, after: vendor, request });
    return apiOk({ vendor });
  } catch (error) {
    return handleRouteError(error);
  }
}

export async function DELETE(request: Request, context: RouteContext) {
  try {
    const user = await requireUser("finance:update");
    const { id } = await context.params;
    const before = await prisma.vendor.findFirst({ where: { id, companyId: user.companyId } });
    if (!before) throw new Error("NOT_FOUND");
    await prisma.vendor.delete({ where: { id } });
    await writeAuditLog({ user, action: AuditAction.DELETE, entityType: "Vendor", entityId: id, before, request });
    return apiOk({ ok: true });
  } catch (error) {
    return handleRouteError(error);
  }
}
