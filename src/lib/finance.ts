import { ApprovalStatus, AuditAction, ExpenseKind, PaymentStatus, Role, TransactionDirection, TransactionType } from "@/generated/prisma/client";
import { SessionUser } from "@/lib/auth";
import { asDecimal, Decimal } from "@/lib/decimal";
import { prisma } from "@/lib/prisma";

type Db = typeof prisma;

type AuditInput = {
  user?: SessionUser | null;
  companyId?: string | null;
  action: AuditAction;
  entityType: string;
  entityId?: string | null;
  before?: unknown;
  after?: unknown;
  request?: Request;
};

export async function writeAuditLog(input: AuditInput) {
  await prisma.auditLog.create({
    data: {
      companyId: input.companyId ?? input.user?.companyId,
      userId: input.user?.id,
      action: input.action,
      entityType: input.entityType,
      entityId: input.entityId,
      before: input.before === undefined ? undefined : JSON.parse(JSON.stringify(input.before)),
      after: input.after === undefined ? undefined : JSON.parse(JSON.stringify(input.after)),
      ipAddress: input.request?.headers.get("x-forwarded-for")?.split(",")[0],
      userAgent: input.request?.headers.get("user-agent"),
    },
  });
}

export function isOwnerAdmin(user: Pick<SessionUser, "role"> | null | undefined) {
  return user?.role === Role.OWNER_ADMIN;
}

type LedgerInput = {
  companyId: string;
  createdById?: string | null;
  bankAccountId?: string | null;
  incomeId?: string | null;
  expenseId?: string | null;
  purchaseId?: string | null;
  investmentId?: string | null;
  invoiceId?: string | null;
  reversalOfId?: string | null;
  type: TransactionType;
  direction: TransactionDirection;
  date: Date;
  description: string;
  amount: string | number | Decimal;
  vatAmount?: string | number | Decimal | null;
  totalAmount: string | number | Decimal;
  paymentMethod?: string | null;
  referenceNumber?: string | null;
  status?: ApprovalStatus;
  notes?: string | null;
};

export async function postLedgerTransaction(db: Db, input: LedgerInput) {
  const totalAmount = asDecimal(input.totalAmount);
  const signed = input.direction === TransactionDirection.INFLOW ? totalAmount : input.direction === TransactionDirection.OUTFLOW ? totalAmount.negated() : new Decimal(0);

  let balanceAfter: Decimal | undefined;

  if (input.bankAccountId) {
    const account = await db.bankAccount.findFirstOrThrow({
      where: {
        id: input.bankAccountId,
        companyId: input.companyId,
      },
    });
    balanceAfter = asDecimal(account.currentBalance).plus(signed);

    await db.bankAccount.update({
      where: { id: account.id },
      data: { currentBalance: balanceAfter },
    });
  } else {
    const latest = await db.transaction.findFirst({
      where: { companyId: input.companyId },
      orderBy: [{ date: "desc" }, { createdAt: "desc" }],
    });
    balanceAfter = asDecimal(latest?.balanceAfter ?? 0).plus(signed);
  }

  return db.transaction.create({
    data: {
      companyId: input.companyId,
      createdById: input.createdById,
      bankAccountId: input.bankAccountId,
      incomeId: input.incomeId,
      expenseId: input.expenseId,
      purchaseId: input.purchaseId,
      investmentId: input.investmentId,
      invoiceId: input.invoiceId,
      reversalOfId: input.reversalOfId,
      type: input.type,
      direction: input.direction,
      date: input.date,
      description: input.description,
      amount: asDecimal(input.amount),
      vatAmount: asDecimal(input.vatAmount),
      totalAmount,
      balanceAfter,
      paymentMethod: input.paymentMethod as never,
      referenceNumber: input.referenceNumber,
      status: input.status ?? ApprovalStatus.APPROVED,
      notes: input.notes,
    },
  });
}

export async function approveExpenseTransaction(db: Db, expenseId: string, user: SessionUser) {
  const expense = await db.expense.findFirstOrThrow({
    where: { id: expenseId, companyId: user.companyId },
    include: { transaction: true },
  });

  if (expense.transaction) {
    return expense.transaction;
  }

  return postLedgerTransaction(db, {
    companyId: expense.companyId,
    createdById: user.id,
    bankAccountId: expense.paidFromBankAccountId,
    expenseId: expense.id,
    type: expense.kind === ExpenseKind.ADDITIONAL ? TransactionType.ADDITIONAL_EXPENSE : TransactionType.EXPENSE,
    direction: TransactionDirection.OUTFLOW,
    date: expense.date,
    description: `${expense.vendorName} - ${expense.kind.toLowerCase().replaceAll("_", " ")}`,
    amount: expense.amountExcludingVat,
    vatAmount: expense.vatAmount,
    totalAmount: expense.totalAmount,
    paymentMethod: expense.paymentMethod,
    referenceNumber: expense.referenceNumber,
  });
}

export async function approvePurchaseTransaction(db: Db, purchaseId: string, user: SessionUser) {
  const purchase = await db.purchase.findFirstOrThrow({
    where: { id: purchaseId, companyId: user.companyId },
    include: { transaction: true },
  });

  if (purchase.transaction || purchase.paymentStatus !== PaymentStatus.PAID) {
    return purchase.transaction;
  }

  const amountExcludingVat = asDecimal(purchase.unitPrice).mul(purchase.quantity);

  return postLedgerTransaction(db, {
    companyId: purchase.companyId,
    createdById: user.id,
    bankAccountId: purchase.paidFromBankAccountId,
    purchaseId: purchase.id,
    type: TransactionType.PURCHASE,
    direction: TransactionDirection.OUTFLOW,
    date: purchase.purchaseDate,
    description: purchase.itemService,
    amount: amountExcludingVat,
    vatAmount: purchase.vatAmount,
    totalAmount: purchase.totalAmount,
    paymentMethod: purchase.paidFromBankAccountId ? "BANK_TRANSFER" : undefined,
    referenceNumber: purchase.referenceNumber,
  });
}

export async function createReversal(transactionId: string, user: SessionUser, notes?: string | null) {
  return prisma.$transaction(async (db) => {
    const original = await db.transaction.findFirstOrThrow({
      where: {
        id: transactionId,
        companyId: user.companyId,
      },
    });

    const direction =
      original.direction === TransactionDirection.INFLOW
        ? TransactionDirection.OUTFLOW
        : original.direction === TransactionDirection.OUTFLOW
          ? TransactionDirection.INFLOW
          : TransactionDirection.NEUTRAL;

    const reversal = await postLedgerTransaction(db as Db, {
      companyId: original.companyId,
      createdById: user.id,
      bankAccountId: original.bankAccountId,
      reversalOfId: original.id,
      type: TransactionType.REVERSAL,
      direction,
      date: new Date(),
      description: `Reversal: ${original.description}`,
      amount: original.amount,
      vatAmount: original.vatAmount,
      totalAmount: original.totalAmount,
      paymentMethod: original.paymentMethod,
      referenceNumber: original.referenceNumber,
      notes,
    });

    await db.transaction.update({
      where: { id: original.id },
      data: { status: ApprovalStatus.REVERSED },
    });

    return reversal;
  });
}

export function financialRecordCannotBeDeleted(record: { approvalStatus?: ApprovalStatus | null; transaction?: unknown }) {
  return record.approvalStatus === ApprovalStatus.APPROVED || Boolean(record.transaction);
}

function transactionSignedAmount(transaction: { direction: TransactionDirection; totalAmount: Decimal | string | number }) {
  const totalAmount = asDecimal(transaction.totalAmount);
  return transaction.direction === TransactionDirection.INFLOW
    ? totalAmount
    : transaction.direction === TransactionDirection.OUTFLOW
      ? totalAmount.negated()
      : new Decimal(0);
}

export async function recalculateLedgerBalances(db: Db, companyId: string) {
  const [transactions, bankAccounts] = await Promise.all([
    db.transaction.findMany({
      where: { companyId },
      orderBy: [{ date: "asc" }, { createdAt: "asc" }],
      select: { id: true, bankAccountId: true, direction: true, totalAmount: true },
    }),
    db.bankAccount.findMany({
      where: { companyId },
      select: { id: true },
    }),
  ]);

  const accountBalances = new Map<string, Decimal>();
  let globalBalance = new Decimal(0);

  for (const transaction of transactions) {
    const signedAmount = transactionSignedAmount(transaction);
    const balanceAfter = transaction.bankAccountId
      ? (accountBalances.get(transaction.bankAccountId) ?? new Decimal(0)).plus(signedAmount)
      : globalBalance.plus(signedAmount);

    if (transaction.bankAccountId) {
      accountBalances.set(transaction.bankAccountId, balanceAfter);
    } else {
      globalBalance = balanceAfter;
    }

    await db.transaction.update({
      where: { id: transaction.id },
      data: { balanceAfter },
    });
  }

  for (const bankAccount of bankAccounts) {
    await db.bankAccount.update({
      where: { id: bankAccount.id },
      data: { currentBalance: accountBalances.get(bankAccount.id) ?? new Decimal(0) },
    });
  }
}

export async function deleteLinkedTransactions(db: Db, companyId: string, transactionId: string) {
  const transaction = await db.transaction.findFirst({
    where: { id: transactionId, companyId },
    include: {
      reversals: {
        select: { id: true },
      },
    },
  });

  if (!transaction) {
    return [];
  }

  const transactionIds = [...transaction.reversals.map((item) => item.id), transaction.id];
  await db.transaction.deleteMany({
    where: {
      companyId,
      id: { in: transactionIds },
    },
  });
  await recalculateLedgerBalances(db, companyId);
  return transactionIds;
}
