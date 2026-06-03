import { AuditAction } from "@/generated/prisma/client";
import { requireUser } from "@/lib/auth";
import { writeAuditLog } from "@/lib/finance";
import { apiOk, handleRouteError, readJson } from "@/lib/http";
import { prisma } from "@/lib/prisma";
import { customerSchema } from "@/lib/validation";

type RouteContext = { params: Promise<{ id: string }> };

export async function GET(_: Request, context: RouteContext) {
  try {
    const user = await requireUser("finance:read");
    const { id } = await context.params;
    const customer = await prisma.customer.findFirst({ where: { id, companyId: user.companyId } });
    if (!customer) throw new Error("NOT_FOUND");
    return apiOk({ customer });
  } catch (error) {
    return handleRouteError(error);
  }
}

export async function PATCH(request: Request, context: RouteContext) {
  try {
    const user = await requireUser("finance:update");
    const { id } = await context.params;
    const before = await prisma.customer.findFirst({ where: { id, companyId: user.companyId } });
    if (!before) throw new Error("NOT_FOUND");
    const input = await readJson(request, customerSchema.partial());
    const customer = await prisma.customer.update({ where: { id }, data: input });
    await writeAuditLog({ user, action: AuditAction.UPDATE, entityType: "Customer", entityId: id, before, after: customer, request });
    return apiOk({ customer });
  } catch (error) {
    return handleRouteError(error);
  }
}

export async function DELETE(request: Request, context: RouteContext) {
  try {
    const user = await requireUser("finance:update");
    const { id } = await context.params;
    const before = await prisma.customer.findFirst({ where: { id, companyId: user.companyId } });
    if (!before) throw new Error("NOT_FOUND");
    await prisma.customer.delete({ where: { id } });
    await writeAuditLog({ user, action: AuditAction.DELETE, entityType: "Customer", entityId: id, before, request });
    return apiOk({ ok: true });
  } catch (error) {
    return handleRouteError(error);
  }
}
