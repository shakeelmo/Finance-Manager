import { ApprovalStatus, AuditAction } from "@/generated/prisma/client";
import { requireUser } from "@/lib/auth";
import { approveExpenseTransaction, writeAuditLog } from "@/lib/finance";
import { apiOk, dateRangeFromSearchParams, handleRouteError, pageFromSearchParams, readJson } from "@/lib/http";
import { prisma } from "@/lib/prisma";
import { expenseSchema } from "@/lib/validation";

export async function GET(request: Request) {
  try {
    const user = await requireUser("finance:read");
    const url = new URL(request.url);
    const { skip, take, page, pageSize } = pageFromSearchParams(url.searchParams);
    const q = url.searchParams.get("q");
    const kind = url.searchParams.get("kind");
    const status = url.searchParams.get("status");
    const date = dateRangeFromSearchParams(url.searchParams);

    const where = {
      companyId: user.companyId,
      ...(kind ? { kind: kind as never } : {}),
      ...(status ? { approvalStatus: status as never } : {}),
      ...(date ? { date } : {}),
      ...(q
        ? {
            OR: [
              { vendorName: { contains: q, mode: "insensitive" as const } },
              { referenceNumber: { contains: q, mode: "insensitive" as const } },
              { notes: { contains: q, mode: "insensitive" as const } },
            ],
          }
        : {}),
    };

    const [items, total] = await Promise.all([
      prisma.expense.findMany({
        where,
        include: { vendor: true, category: true, paidFromBankAccount: true, transaction: true, approvals: { orderBy: { createdAt: "desc" } } },
        orderBy: { date: "desc" },
        skip,
        take,
      }),
      prisma.expense.count({ where }),
    ]);

    return apiOk({ items, pagination: { page, pageSize, total } });
  } catch (error) {
    return handleRouteError(error);
  }
}

export async function POST(request: Request) {
  try {
    const user = await requireUser("finance:create");
    const input = await readJson(request, expenseSchema);

    const expense = await prisma.$transaction(async (db) => {
      const created = await db.expense.create({
        data: {
          ...input,
          companyId: user.companyId,
          createdById: user.id,
        },
      });

      if (created.approvalStatus === ApprovalStatus.APPROVED) {
        await approveExpenseTransaction(db as typeof prisma, created.id, user);
      }

      return created;
    });

    await writeAuditLog({ user, action: AuditAction.CREATE, entityType: "Expense", entityId: expense.id, after: expense, request });
    return apiOk({ expense }, { status: 201 });
  } catch (error) {
    return handleRouteError(error);
  }
}
