import { ApprovalStatus, AuditAction } from "@/generated/prisma/client";
import { requireUser } from "@/lib/auth";
import { approvePurchaseTransaction, writeAuditLog } from "@/lib/finance";
import { apiOk, dateRangeFromSearchParams, handleRouteError, pageFromSearchParams, readJson } from "@/lib/http";
import { prisma } from "@/lib/prisma";
import { purchaseSchema } from "@/lib/validation";

export async function GET(request: Request) {
  try {
    const user = await requireUser("finance:read");
    const url = new URL(request.url);
    const { skip, take, page, pageSize } = pageFromSearchParams(url.searchParams);
    const q = url.searchParams.get("q");
    const type = url.searchParams.get("type");
    const status = url.searchParams.get("status");
    const date = dateRangeFromSearchParams(url.searchParams);
    const where = {
      companyId: user.companyId,
      ...(type ? { type: type as never } : {}),
      ...(status ? { approvalStatus: status as never } : {}),
      ...(date ? { purchaseDate: date } : {}),
      ...(q
        ? {
            OR: [
              { itemService: { contains: q, mode: "insensitive" as const } },
              { referenceNumber: { contains: q, mode: "insensitive" as const } },
              { notes: { contains: q, mode: "insensitive" as const } },
            ],
          }
        : {}),
    };

    const [items, total] = await Promise.all([
      prisma.purchase.findMany({
        where,
        include: { supplier: true, category: true, paidFromBankAccount: true, transaction: true, approvals: { orderBy: { createdAt: "desc" } } },
        orderBy: { purchaseDate: "desc" },
        skip,
        take,
      }),
      prisma.purchase.count({ where }),
    ]);

    return apiOk({ items, pagination: { page, pageSize, total } });
  } catch (error) {
    return handleRouteError(error);
  }
}

export async function POST(request: Request) {
  try {
    const user = await requireUser("finance:create");
    const input = await readJson(request, purchaseSchema);
    const purchase = await prisma.$transaction(async (db) => {
      const created = await db.purchase.create({
        data: {
          ...input,
          companyId: user.companyId,
          createdById: user.id,
        },
      });

      if (created.approvalStatus === ApprovalStatus.APPROVED) {
        await approvePurchaseTransaction(db as typeof prisma, created.id, user);
      }

      return created;
    });

    await writeAuditLog({ user, action: AuditAction.CREATE, entityType: "Purchase", entityId: purchase.id, after: purchase, request });
    return apiOk({ purchase }, { status: 201 });
  } catch (error) {
    return handleRouteError(error);
  }
}
