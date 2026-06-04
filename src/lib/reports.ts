import { ApprovalStatus, TransactionDirection } from "@/generated/prisma/client";
import { asDecimal } from "@/lib/decimal";
import { prisma } from "@/lib/prisma";

export async function getDashboardSummary(companyId: string) {
  const [
    company,
    bankAccounts,
    incomeTotal,
    expenseTotal,
    purchaseTotal,
    investmentTotal,
    outstandingInvoices,
    unpaidPurchases,
    transactions,
    expenseCategories,
  ] = await Promise.all([
    prisma.company.findUnique({ where: { id: companyId } }),
    prisma.bankAccount.findMany({ where: { companyId, isActive: true }, orderBy: { isDefault: "desc" } }),
    prisma.income.aggregate({ where: { companyId }, _sum: { amount: true, vatAmount: true } }),
    prisma.expense.aggregate({ where: { companyId, approvalStatus: ApprovalStatus.APPROVED }, _sum: { totalAmount: true, vatAmount: true } }),
    prisma.purchase.aggregate({ where: { companyId, approvalStatus: ApprovalStatus.APPROVED }, _sum: { totalAmount: true, vatAmount: true } }),
    prisma.investment.aggregate({ where: { companyId }, _sum: { amountInvested: true } }),
    prisma.invoice.findMany({
      where: { companyId, paymentStatus: { in: ["UNPAID", "PARTIAL", "OVERDUE"] } },
      orderBy: { invoiceDate: "desc" },
      take: 8,
      include: { customer: true },
    }),
    prisma.purchase.findMany({
      where: { companyId, paymentStatus: { in: ["UNPAID", "PARTIAL", "OVERDUE"] } },
      orderBy: { purchaseDate: "desc" },
      take: 8,
      include: { supplier: true },
    }),
    prisma.transaction.findMany({
      where: { companyId },
      orderBy: [{ date: "asc" }, { createdAt: "asc" }],
      take: 500,
    }),
    prisma.expense.groupBy({
      by: ["kind"],
      where: { companyId, approvalStatus: ApprovalStatus.APPROVED },
      _sum: { totalAmount: true },
      orderBy: { _sum: { totalAmount: "desc" } },
    }),
  ]);

  const bankCashBalance = bankAccounts.reduce((total, account) => total.plus(account.currentBalance), asDecimal(0));
  const openingCapital = asDecimal(company?.openingCapital);
  const hasPostedTransactions = transactions.length > 0;
  const currentCashBalance =
    hasPostedTransactions || !bankCashBalance.isZero()
      ? bankCashBalance
      : openingCapital;
  const totalIncome = asDecimal(incomeTotal._sum.amount);
  const totalExpenses = asDecimal(expenseTotal._sum.totalAmount);
  const totalPurchases = asDecimal(purchaseTotal._sum.totalAmount);
  const totalInvestments = asDecimal(investmentTotal._sum.amountInvested);
  const outputVat = asDecimal(incomeTotal._sum.vatAmount);
  const inputVat = asDecimal(expenseTotal._sum.vatAmount).plus(asDecimal(purchaseTotal._sum.vatAmount));
  const vatPayable = outputVat.minus(inputVat);
  const profitLoss = totalIncome.minus(totalExpenses).minus(totalPurchases);

  const monthlyMap = new Map<string, { month: string; inflow: number; outflow: number; closing: number }>();

  if (!hasPostedTransactions && !openingCapital.isZero() && company?.fiscalYearStart) {
    const month = company.fiscalYearStart.toISOString().slice(0, 7);
    monthlyMap.set(month, {
      month,
      inflow: openingCapital.toNumber(),
      outflow: 0,
      closing: openingCapital.toNumber(),
    });
  }

  for (const transaction of transactions) {
    const month = transaction.date.toISOString().slice(0, 7);
    const item = monthlyMap.get(month) ?? { month, inflow: 0, outflow: 0, closing: 0 };
    const amount = asDecimal(transaction.totalAmount).toNumber();

    if (transaction.direction === TransactionDirection.INFLOW) {
      item.inflow += amount;
    }

    if (transaction.direction === TransactionDirection.OUTFLOW) {
      item.outflow += amount;
    }

    item.closing = asDecimal(transaction.balanceAfter).toNumber();
    monthlyMap.set(month, item);
  }

  return {
    company,
    bankAccounts,
    metrics: {
      currentCashBalance,
      totalIncome,
      totalExpenses,
      totalPurchases,
      totalInvestments,
      profitLoss,
      outputVat,
      inputVat,
      vatPayable,
    },
    monthlyCashFlow: Array.from(monthlyMap.values()).slice(-12),
    expenseByCategory: expenseCategories.map((item) => ({
      name: item.kind,
      amount: item._sum.totalAmount ?? 0,
    })),
    outstandingInvoices,
    unpaidPurchases,
  };
}
