import { AuditAction } from "@/generated/prisma/client";
import { requireUser } from "@/lib/auth";
import { deleteLinkedTransactions, isOwnerAdmin, writeAuditLog } from "@/lib/finance";
import { apiError, apiOk, handleRouteError, readJson } from "@/lib/http";
import { prisma } from "@/lib/prisma";
import { incomeSchema } from "@/lib/validation";

type RouteContext = { params: Promise<{ id: string }> };

export async function GET(_: Request, context: RouteContext) {
  try {
    const user = await requireUser("finance:read");
    const { id } = await context.params;
    const income = await prisma.income.findFirst({
      where: { id, companyId: user.companyId },
      include: { customer: true, bankAccount: true, category: true, transaction: true, attachments: true },
    });

    if (!income) throw new Error("NOT_FOUND");
    return apiOk({ income });
  } catch (error) {
    return handleRouteError(error);
  }
}

export async function PATCH(request: Request, context: RouteContext) {
  try {
    const user = await requireUser("finance:update");
    const { id } = await context.params;
    const before = await prisma.income.findFirst({
      where: { id, companyId: user.companyId },
      include: { transaction: true },
    });

    if (!before) throw new Error("NOT_FOUND");
    if (before.transaction) return apiError("Posted income cannot be edited. Create a reversal entry instead.", 409);

    const input = await readJson(request, incomeSchema.partial());
    const income = await prisma.income.update({ where: { id }, data: input });

    await writeAuditLog({ user, action: AuditAction.UPDATE, entityType: "Income", entityId: id, before, after: income, request });
    return apiOk({ income });
  } catch (error) {
    return handleRouteError(error);
  }
}

export async function DELETE(request: Request, context: RouteContext) {
  try {
    const user = await requireUser("finance:update");
    const { id } = await context.params;
    const before = await prisma.income.findFirst({
      where: { id, companyId: user.companyId },
      include: { transaction: true },
    });

    if (!before) throw new Error("NOT_FOUND");
    const ownerOverride = Boolean(before.transaction) && isOwnerAdmin(user);

    if (before.transaction && !ownerOverride) {
      return apiError("Posted income cannot be deleted. Create a reversal entry instead.", 409);
    }

    const auditAfter = await prisma.$transaction(async (db) => {
      const deletedTransactionIds = before.transaction ? await deleteLinkedTransactions(db as typeof prisma, user.companyId, before.transaction.id) : [];
      await db.attachment.deleteMany({ where: { incomeId: id } });
      await db.income.delete({ where: { id } });

      return {
        deleted: true,
        ownerOverride,
        deletedTransactionIds,
      };
    });

    await writeAuditLog({ user, action: AuditAction.DELETE, entityType: "Income", entityId: id, before, after: auditAfter, request });
    return apiOk({ ok: true });
  } catch (error) {
    return handleRouteError(error);
  }
}
