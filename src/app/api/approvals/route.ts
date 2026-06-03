import { ApprovalAction, ApprovalStatus, AuditAction } from "@/generated/prisma/client";
import { requireUser } from "@/lib/auth";
import { approveExpenseTransaction, approvePurchaseTransaction, writeAuditLog } from "@/lib/finance";
import { apiOk, handleRouteError, readJson } from "@/lib/http";
import { prisma } from "@/lib/prisma";
import { approvalSchema } from "@/lib/validation";

export async function GET() {
  try {
    const user = await requireUser("finance:read");
    const approvals = await prisma.approval.findMany({
      where: { companyId: user.companyId },
      include: { reviewer: { select: { id: true, name: true, role: true } }, expense: true, purchase: true },
      orderBy: { createdAt: "desc" },
      take: 100,
    });

    return apiOk({ items: approvals });
  } catch (error) {
    return handleRouteError(error);
  }
}

export async function POST(request: Request) {
  try {
    const user = await requireUser("finance:approve");
    const input = await readJson(request, approvalSchema);

    const result = await prisma.$transaction(async (db) => {
      const approval = await db.approval.create({
        data: {
          companyId: user.companyId,
          expenseId: input.expenseId,
          purchaseId: input.purchaseId,
          reviewerId: user.id,
          action: input.action,
          status: input.status,
          comments: input.comments,
        },
      });

      if (input.expenseId) {
        await db.expense.update({
          where: { id: input.expenseId },
          data: { approvalStatus: input.status },
        });

        if (input.action === ApprovalAction.APPROVED || input.status === ApprovalStatus.APPROVED) {
          await approveExpenseTransaction(db as typeof prisma, input.expenseId, user);
        }
      }

      if (input.purchaseId) {
        await db.purchase.update({
          where: { id: input.purchaseId },
          data: { approvalStatus: input.status },
        });

        if (input.action === ApprovalAction.APPROVED || input.status === ApprovalStatus.APPROVED) {
          await approvePurchaseTransaction(db as typeof prisma, input.purchaseId, user);
        }
      }

      return approval;
    });

    await writeAuditLog({
      user,
      action: input.status === ApprovalStatus.REJECTED ? AuditAction.REJECT : AuditAction.APPROVE,
      entityType: input.expenseId ? "Expense" : "Purchase",
      entityId: input.expenseId ?? input.purchaseId,
      after: result,
      request,
    });

    return apiOk({ approval: result }, { status: 201 });
  } catch (error) {
    return handleRouteError(error);
  }
}
