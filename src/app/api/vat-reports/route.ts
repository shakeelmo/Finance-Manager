import { VATReportStatus } from "@/generated/prisma/client";
import { asDecimal } from "@/lib/decimal";
import { requireUser } from "@/lib/auth";
import { apiOk, handleRouteError, pageFromSearchParams, readJson } from "@/lib/http";
import { prisma } from "@/lib/prisma";
import { vatReportSchema } from "@/lib/validation";

export async function GET(request: Request) {
  try {
    const user = await requireUser("reports:read");
    const url = new URL(request.url);
    const { skip, take, page, pageSize } = pageFromSearchParams(url.searchParams);
    const [items, total] = await Promise.all([
      prisma.vATReport.findMany({ where: { companyId: user.companyId }, orderBy: { periodStart: "desc" }, skip, take }),
      prisma.vATReport.count({ where: { companyId: user.companyId } }),
    ]);

    return apiOk({ items, pagination: { page, pageSize, total } });
  } catch (error) {
    return handleRouteError(error);
  }
}

export async function POST(request: Request) {
  try {
    const user = await requireUser("finance:create");
    const input = await readJson(request, vatReportSchema);
    const range = { gte: input.periodStart, lte: input.periodEnd };
    const [incomeVat, expenseVat, purchaseVat] = await Promise.all([
      prisma.income.aggregate({ where: { companyId: user.companyId, date: range }, _sum: { vatAmount: true } }),
      prisma.expense.aggregate({ where: { companyId: user.companyId, date: range }, _sum: { vatAmount: true } }),
      prisma.purchase.aggregate({ where: { companyId: user.companyId, purchaseDate: range }, _sum: { vatAmount: true } }),
    ]);

    const outputVat = asDecimal(incomeVat._sum.vatAmount);
    const inputVat = asDecimal(expenseVat._sum.vatAmount).plus(asDecimal(purchaseVat._sum.vatAmount));
    const netVat = outputVat.minus(inputVat);

    const report = await prisma.vATReport.upsert({
      where: {
        companyId_periodStart_periodEnd: {
          companyId: user.companyId,
          periodStart: input.periodStart,
          periodEnd: input.periodEnd,
        },
      },
      create: {
        companyId: user.companyId,
        periodStart: input.periodStart,
        periodEnd: input.periodEnd,
        outputVat,
        inputVat,
        netVat,
        status: VATReportStatus.READY,
      },
      update: {
        outputVat,
        inputVat,
        netVat,
        status: VATReportStatus.READY,
      },
    });

    return apiOk({ report }, { status: 201 });
  } catch (error) {
    return handleRouteError(error);
  }
}
