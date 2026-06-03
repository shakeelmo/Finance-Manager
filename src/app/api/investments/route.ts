import { ApprovalStatus, AuditAction, TransactionDirection, TransactionType } from "@/generated/prisma/client";
import { requireUser } from "@/lib/auth";
import { postLedgerTransaction, writeAuditLog } from "@/lib/finance";
import { apiOk, dateRangeFromSearchParams, handleRouteError, pageFromSearchParams, readJson } from "@/lib/http";
import { prisma } from "@/lib/prisma";
import { investmentSchema } from "@/lib/validation";

export async function GET(request: Request) {
  try {
    const user = await requireUser("finance:read");
    const url = new URL(request.url);
    const { skip, take, page, pageSize } = pageFromSearchParams(url.searchParams);
    const status = url.searchParams.get("status");
    const type = url.searchParams.get("type");
    const date = dateRangeFromSearchParams(url.searchParams);
    const where = {
      companyId: user.companyId,
      ...(type ? { type: type as never } : {}),
      ...(status ? { status: status as never } : {}),
      ...(date ? { date } : {}),
    };

    const [items, total] = await Promise.all([
      prisma.investment.findMany({ where, include: { transaction: true }, orderBy: { date: "desc" }, skip, take }),
      prisma.investment.count({ where }),
    ]);

    return apiOk({ items, pagination: { page, pageSize, total } });
  } catch (error) {
    return handleRouteError(error);
  }
}

export async function POST(request: Request) {
  try {
    const user = await requireUser("finance:create");
    const input = await readJson(request, investmentSchema);
    const defaultAccount = await prisma.bankAccount.findFirst({ where: { companyId: user.companyId, isDefault: true } });

    const investment = await prisma.$transaction(async (db) => {
      const created = await db.investment.create({
        data: {
          ...input,
          companyId: user.companyId,
          createdById: user.id,
        },
      });

      await postLedgerTransaction(db as typeof prisma, {
        companyId: user.companyId,
        createdById: user.id,
        bankAccountId: defaultAccount?.id,
        investmentId: created.id,
        type: TransactionType.INVESTMENT,
        direction: TransactionDirection.OUTFLOW,
        date: created.date,
        description: `${created.type.toLowerCase().replaceAll("_", " ")} investment`,
        amount: created.amountInvested,
        totalAmount: created.amountInvested,
        status: ApprovalStatus.APPROVED,
      });

      return created;
    });

    await writeAuditLog({ user, action: AuditAction.CREATE, entityType: "Investment", entityId: investment.id, after: investment, request });
    return apiOk({ investment }, { status: 201 });
  } catch (error) {
    return handleRouteError(error);
  }
}
