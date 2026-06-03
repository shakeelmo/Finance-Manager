import { AuditAction } from "@/generated/prisma/client";
import { requireUser } from "@/lib/auth";
import { deleteLinkedTransactions, financialRecordCannotBeDeleted, isOwnerAdmin, writeAuditLog } from "@/lib/finance";
import { apiError, apiOk, handleRouteError, readJson } from "@/lib/http";
import { prisma } from "@/lib/prisma";
import { purchaseSchema } from "@/lib/validation";

type RouteContext = { params: Promise<{ id: string }> };

export async function GET(_: Request, context: RouteContext) {
  try {
    const user = await requireUser("finance:read");
    const { id } = await context.params;
    const purchase = await prisma.purchase.findFirst({
      where: { id, companyId: user.companyId },
      include: { supplier: true, category: true, paidFromBankAccount: true, transaction: true, attachments: true, approvals: true },
    });

    if (!purchase) throw new Error("NOT_FOUND");
    return apiOk({ purchase });
  } catch (error) {
    return handleRouteError(error);
  }
}

export async function PATCH(request: Request, context: RouteContext) {
  try {
    const user = await requireUser("finance:update");
    const { id } = await context.params;
    const before = await prisma.purchase.findFirst({
      where: { id, companyId: user.companyId },
      include: { transaction: true },
    });

    if (!before) throw new Error("NOT_FOUND");
    if (financialRecordCannotBeDeleted(before)) return apiError("Approved or posted purchases cannot be edited. Use approval actions or reversal entries.", 409);

    const input = await readJson(request, purchaseSchema.partial());
    const purchase = await prisma.purchase.update({ where: { id }, data: input });

    await writeAuditLog({ user, action: AuditAction.UPDATE, entityType: "Purchase", entityId: id, before, after: purchase, request });
    return apiOk({ purchase });
  } catch (error) {
    return handleRouteError(error);
  }
}

export async function DELETE(request: Request, context: RouteContext) {
  try {
    const user = await requireUser("finance:update");
    const { id } = await context.params;
    const before = await prisma.purchase.findFirst({
      where: { id, companyId: user.companyId },
      include: { transaction: true },
    });

    if (!before) throw new Error("NOT_FOUND");
    const ownerOverride = financialRecordCannotBeDeleted(before) && isOwnerAdmin(user);

    if (financialRecordCannotBeDeleted(before) && !ownerOverride) {
      return apiError("Approved or posted purchases cannot be deleted. Create a reversal entry instead.", 409);
    }

    const auditAfter = await prisma.$transaction(async (db) => {
      const deletedTransactionIds = before.transaction ? await deleteLinkedTransactions(db as typeof prisma, user.companyId, before.transaction.id) : [];
      await db.attachment.deleteMany({ where: { purchaseId: id } });
      await db.approval.deleteMany({ where: { purchaseId: id } });
      await db.purchase.delete({ where: { id } });

      return {
        deleted: true,
        ownerOverride,
        deletedTransactionIds,
      };
    });

    await writeAuditLog({ user, action: AuditAction.DELETE, entityType: "Purchase", entityId: id, before, after: auditAfter, request });
    return apiOk({ ok: true });
  } catch (error) {
    return handleRouteError(error);
  }
}
