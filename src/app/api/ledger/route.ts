import { AuditAction } from "@/generated/prisma/client";
import { requireUser } from "@/lib/auth";
import { asDecimal } from "@/lib/decimal";
import { createReversal, writeAuditLog } from "@/lib/finance";
import { apiOk, dateRangeFromSearchParams, handleRouteError, pageFromSearchParams, readJson } from "@/lib/http";
import { prisma } from "@/lib/prisma";
import { z } from "zod";

const reversalSchema = z.object({
  transactionId: z.string().min(1),
  notes: z.string().optional().nullable(),
});

export async function GET(request: Request) {
  try {
    const user = await requireUser("finance:read");
    const url = new URL(request.url);
    const { skip, take, page, pageSize } = pageFromSearchParams(url.searchParams);
    const type = url.searchParams.get("type");
    const date = dateRangeFromSearchParams(url.searchParams);
    const where = {
      companyId: user.companyId,
      ...(type ? { type: type as never } : {}),
      ...(date ? { date } : {}),
    };

    const [company, items, total] = await Promise.all([
      prisma.company.findUnique({
        where: { id: user.companyId },
        select: { id: true, openingCapital: true, fiscalYearStart: true, currency: true },
      }),
      prisma.transaction.findMany({
        where,
        include: { bankAccount: true, income: true, expense: true, purchase: true, investment: true, invoice: true, reversalOf: true },
        orderBy: [{ date: "desc" }, { createdAt: "desc" }],
        skip,
        take,
      }),
      prisma.transaction.count({ where }),
    ]);

    const openingCapital = asDecimal(company?.openingCapital);
    const includeOpeningRow = total === 0 && openingCapital.greaterThan(0) && !type && !date && page === 1;
    const openingRow = includeOpeningRow
      ? [{
          id: `opening-${user.companyId}`,
          companyId: user.companyId,
          createdById: null,
          bankAccountId: null,
          bankAccount: null,
          incomeId: null,
          income: null,
          expenseId: null,
          expense: null,
          purchaseId: null,
          purchase: null,
          investmentId: null,
          investment: null,
          invoiceId: null,
          invoice: null,
          reversalOfId: null,
          reversalOf: null,
          type: "OPENING_BALANCE",
          direction: "INFLOW",
          date: company?.fiscalYearStart ?? new Date(),
          description: "Opening capital balance",
          amount: openingCapital.toFixed(2),
          vatAmount: "0.00",
          totalAmount: openingCapital.toFixed(2),
          balanceAfter: openingCapital.toFixed(2),
          paymentMethod: null,
          referenceNumber: null,
          status: "APPROVED",
          notes: "Derived from company opening capital",
          createdAt: company?.fiscalYearStart ?? new Date(),
          updatedAt: company?.fiscalYearStart ?? new Date(),
        }]
      : [];

    return apiOk({ items: [...openingRow, ...items], pagination: { page, pageSize, total: total + openingRow.length } });
  } catch (error) {
    return handleRouteError(error);
  }
}

export async function POST(request: Request) {
  try {
    const user = await requireUser("finance:update");
    const input = await readJson(request, reversalSchema);
    const reversal = await createReversal(input.transactionId, user, input.notes);
    await writeAuditLog({ user, action: AuditAction.REVERSE, entityType: "Transaction", entityId: input.transactionId, after: reversal, request });
    return apiOk({ transaction: reversal }, { status: 201 });
  } catch (error) {
    return handleRouteError(error);
  }
}
