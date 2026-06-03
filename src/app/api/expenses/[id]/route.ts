import { AuditAction } from "@/generated/prisma/client";
import { requireUser } from "@/lib/auth";
import { deleteLinkedTransactions, financialRecordCannotBeDeleted, isOwnerAdmin, writeAuditLog } from "@/lib/finance";
import { apiError, apiOk, handleRouteError, readJson } from "@/lib/http";
import { prisma } from "@/lib/prisma";
import { expenseSchema } from "@/lib/validation";

type RouteContext = { params: Promise<{ id: string }> };

export async function GET(_: Request, context: RouteContext) {
  try {
    const user = await requireUser("finance:read");
    const { id } = await context.params;
    const expense = await prisma.expense.findFirst({
      where: { id, companyId: user.companyId },
      include: { vendor: true, category: true, paidFromBankAccount: true, transaction: true, attachments: true, approvals: true },
    });

    if (!expense) throw new Error("NOT_FOUND");
    return apiOk({ expense });
  } catch (error) {
    return handleRouteError(error);
  }
}

export async function PATCH(request: Request, context: RouteContext) {
  try {
    const user = await requireUser("finance:update");
    const { id } = await context.params;
    const before = await prisma.expense.findFirst({
      where: { id, companyId: user.companyId },
      include: { transaction: true },
    });

    if (!before) throw new Error("NOT_FOUND");
    if (financialRecordCannotBeDeleted(before)) return apiError("Approved or posted expenses cannot be edited. Use approval actions or reversal entries.", 409);

    const input = await readJson(request, expenseSchema.partial());
    const expense = await prisma.expense.update({ where: { id }, data: input });

    await writeAuditLog({ user, action: AuditAction.UPDATE, entityType: "Expense", entityId: id, before, after: expense, request });
    return apiOk({ expense });
  } catch (error) {
    return handleRouteError(error);
  }
}

export async function DELETE(request: Request, context: RouteContext) {
  try {
    const user = await requireUser("finance:update");
    const { id } = await context.params;
    const before = await prisma.expense.findFirst({
      where: { id, companyId: user.companyId },
      include: { transaction: true },
    });

    if (!before) throw new Error("NOT_FOUND");
    const ownerOverride = financialRecordCannotBeDeleted(before) && isOwnerAdmin(user);

    if (financialRecordCannotBeDeleted(before) && !ownerOverride) {
      return apiError("Approved or posted expenses cannot be deleted. Create a reversal entry instead.", 409);
    }

    const auditAfter = await prisma.$transaction(async (db) => {
      const deletedTransactionIds = before.transaction ? await deleteLinkedTransactions(db as typeof prisma, user.companyId, before.transaction.id) : [];
      await db.attachment.deleteMany({ where: { expenseId: id } });
      await db.approval.deleteMany({ where: { expenseId: id } });
      await db.expense.delete({ where: { id } });

      return {
        deleted: true,
        ownerOverride,
        deletedTransactionIds,
      };
    });

    await writeAuditLog({ user, action: AuditAction.DELETE, entityType: "Expense", entityId: id, before, after: auditAfter, request });
    return apiOk({ ok: true });
  } catch (error) {
    return handleRouteError(error);
  }
}
