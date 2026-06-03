import { AuditAction } from "@/generated/prisma/client";
import { requireUser } from "@/lib/auth";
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

    const [items, total] = await Promise.all([
      prisma.transaction.findMany({
        where,
        include: { bankAccount: true, income: true, expense: true, purchase: true, investment: true, invoice: true, reversalOf: true },
        orderBy: [{ date: "desc" }, { createdAt: "desc" }],
        skip,
        take,
      }),
      prisma.transaction.count({ where }),
    ]);

    return apiOk({ items, pagination: { page, pageSize, total } });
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
