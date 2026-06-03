import { AuditAction } from "@/generated/prisma/client";
import { requireUser } from "@/lib/auth";
import { deleteLinkedTransactions, isOwnerAdmin, writeAuditLog } from "@/lib/finance";
import { apiError, apiOk, handleRouteError, readJson } from "@/lib/http";
import { prisma } from "@/lib/prisma";
import { investmentSchema } from "@/lib/validation";

type RouteContext = { params: Promise<{ id: string }> };

export async function GET(_: Request, context: RouteContext) {
  try {
    const user = await requireUser("finance:read");
    const { id } = await context.params;
    const investment = await prisma.investment.findFirst({
      where: { id, companyId: user.companyId },
      include: { transaction: true, attachments: true },
    });

    if (!investment) throw new Error("NOT_FOUND");
    return apiOk({ investment });
  } catch (error) {
    return handleRouteError(error);
  }
}

export async function PATCH(request: Request, context: RouteContext) {
  try {
    const user = await requireUser("finance:update");
    const { id } = await context.params;
    const before = await prisma.investment.findFirst({ where: { id, companyId: user.companyId }, include: { transaction: true } });
    if (!before) throw new Error("NOT_FOUND");
    if (before.transaction) return apiError("Posted investments cannot be edited. Create a reversal entry instead.", 409);

    const input = await readJson(request, investmentSchema.partial());
    const investment = await prisma.investment.update({ where: { id }, data: input });
    await writeAuditLog({ user, action: AuditAction.UPDATE, entityType: "Investment", entityId: id, before, after: investment, request });
    return apiOk({ investment });
  } catch (error) {
    return handleRouteError(error);
  }
}

export async function DELETE(request: Request, context: RouteContext) {
  try {
    const user = await requireUser("finance:update");
    const { id } = await context.params;
    const before = await prisma.investment.findFirst({ where: { id, companyId: user.companyId }, include: { transaction: true } });
    if (!before) throw new Error("NOT_FOUND");
    const ownerOverride = Boolean(before.transaction) && isOwnerAdmin(user);

    if (before.transaction && !ownerOverride) {
      return apiError("Posted investments cannot be deleted. Create a reversal entry instead.", 409);
    }

    const auditAfter = await prisma.$transaction(async (db) => {
      const deletedTransactionIds = before.transaction ? await deleteLinkedTransactions(db as typeof prisma, user.companyId, before.transaction.id) : [];
      await db.attachment.deleteMany({ where: { investmentId: id } });
      await db.investment.delete({ where: { id } });

      return {
        deleted: true,
        ownerOverride,
        deletedTransactionIds,
      };
    });

    await writeAuditLog({ user, action: AuditAction.DELETE, entityType: "Investment", entityId: id, before, after: auditAfter, request });
    return apiOk({ ok: true });
  } catch (error) {
    return handleRouteError(error);
  }
}
