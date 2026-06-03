import { ApprovalStatus, AuditAction, TransactionDirection, TransactionType } from "@/generated/prisma/client";
import { requireUser } from "@/lib/auth";
import { writeAuditLog, postLedgerTransaction } from "@/lib/finance";
import { apiOk, dateRangeFromSearchParams, handleRouteError, pageFromSearchParams, readJson } from "@/lib/http";
import { prisma } from "@/lib/prisma";
import { incomeSchema } from "@/lib/validation";

export async function GET(request: Request) {
  try {
    const user = await requireUser("finance:read");
    const url = new URL(request.url);
    const { skip, take, page, pageSize } = pageFromSearchParams(url.searchParams);
    const q = url.searchParams.get("q");
    const type = url.searchParams.get("type");

    const where = {
      companyId: user.companyId,
      ...(type ? { type: type as never } : {}),
      ...(dateRangeFromSearchParams(url.searchParams) ? { date: dateRangeFromSearchParams(url.searchParams) } : {}),
      ...(q
        ? {
            OR: [
              { source: { contains: q, mode: "insensitive" as const } },
              { referenceNumber: { contains: q, mode: "insensitive" as const } },
              { notes: { contains: q, mode: "insensitive" as const } },
            ],
          }
        : {}),
    };

    const [items, total] = await Promise.all([
      prisma.income.findMany({
        where,
        include: { customer: true, bankAccount: true, category: true, transaction: true },
        orderBy: { date: "desc" },
        skip,
        take,
      }),
      prisma.income.count({ where }),
    ]);

    return apiOk({ items, pagination: { page, pageSize, total } });
  } catch (error) {
    return handleRouteError(error);
  }
}

export async function POST(request: Request) {
  try {
    const user = await requireUser("finance:create");
    const input = await readJson(request, incomeSchema);

    const income = await prisma.$transaction(async (db) => {
      const created = await db.income.create({
        data: {
          ...input,
          companyId: user.companyId,
          createdById: user.id,
        },
      });

      await postLedgerTransaction(db as typeof prisma, {
        companyId: user.companyId,
        createdById: user.id,
        bankAccountId: created.bankAccountId,
        incomeId: created.id,
        type: TransactionType.INCOME,
        direction: TransactionDirection.INFLOW,
        date: created.date,
        description: created.source,
        amount: created.amount,
        vatAmount: created.vatAmount,
        totalAmount: created.amount,
        paymentMethod: created.paymentMethod,
        referenceNumber: created.referenceNumber,
        status: ApprovalStatus.APPROVED,
        notes: created.notes,
      });

      return created;
    });

    await writeAuditLog({ user, action: AuditAction.CREATE, entityType: "Income", entityId: income.id, after: income, request });
    return apiOk({ income }, { status: 201 });
  } catch (error) {
    return handleRouteError(error);
  }
}
