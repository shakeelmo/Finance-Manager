import "dotenv/config";
import { Prisma, PrismaClient, Role, PaymentMethod, IncomeType, ExpenseKind, ApprovalStatus, PurchaseType, PaymentStatus, InvestmentType, RiskLevel, InvestmentStatus, TransactionType, TransactionDirection, CategoryType, VATReportStatus, ApprovalAction, AuditAction } from "../src/generated/prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";
import { Pool } from "pg";
import bcrypt from "bcryptjs";

const pool = new Pool({ connectionString: process.env.DATABASE_URL });
const prisma = new PrismaClient({ adapter: new PrismaPg(pool) });

const d = (value: string | number) => new Prisma.Decimal(value);

async function main() {
  await prisma.auditLog.deleteMany();
  await prisma.attachment.deleteMany();
  await prisma.approval.deleteMany();
  await prisma.transaction.deleteMany();
  await prisma.invoiceItem.deleteMany();
  await prisma.invoice.deleteMany();
  await prisma.investment.deleteMany();
  await prisma.purchase.deleteMany();
  await prisma.expense.deleteMany();
  await prisma.income.deleteMany();
  await prisma.vATReport.deleteMany();
  await prisma.category.deleteMany();
  await prisma.vendor.deleteMany();
  await prisma.customer.deleteMany();
  await prisma.bankAccount.deleteMany();
  await prisma.user.deleteMany();
  await prisma.company.deleteMany();

  const company = await prisma.company.create({
    data: {
      name: "SmartUniit Startup LLC",
      crNumber: "1010998877",
      vatNumber: "300123456700003",
      address: "King Fahd Road, Riyadh 12271, Saudi Arabia",
      openingCapital: d(100000),
      fiscalYearStart: new Date("2026-01-01"),
      defaultVatRate: d(15),
    },
  });

  const passwordHash = await bcrypt.hash("Password123!", 12);
  const ownerPasswordHash = await bcrypt.hash("P@ssw0rd1234@", 12);
  const [owner, accountant, manager] = await Promise.all([
    prisma.user.create({ data: { companyId: company.id, name: "Aisha Al Saud", email: "owner@smartuniit.com", passwordHash, role: Role.OWNER_ADMIN } }),
    prisma.user.create({ data: { companyId: company.id, name: "Shakeel Ali", email: "shakeel.ali@smartuniit.com", passwordHash: ownerPasswordHash, role: Role.OWNER_ADMIN } }),
    prisma.user.create({ data: { companyId: company.id, name: "M. Jaweed", email: "m.jaweed@smartuniit.com", passwordHash: ownerPasswordHash, role: Role.OWNER_ADMIN } }),
    prisma.user.create({ data: { companyId: company.id, name: "Faisal Accountant", email: "accountant@smartuniit.com", passwordHash, role: Role.ACCOUNTANT } }),
    prisma.user.create({ data: { companyId: company.id, name: "Noura Manager", email: "manager@smartuniit.com", passwordHash, role: Role.MANAGER } }),
    prisma.user.create({ data: { companyId: company.id, name: "Omar Viewer", email: "viewer@smartuniit.com", passwordHash, role: Role.VIEWER } }),
  ]);

  const bankAccount = await prisma.bankAccount.create({
    data: {
      companyId: company.id,
      name: "Main SAR Operating Account",
      bankName: "Saudi National Bank",
      iban: "SA0380000000608010167519",
      accountNumber: "608010167519",
      openingBalance: d(100000),
      currentBalance: d(167025),
      isDefault: true,
    },
  });

  const categories = await prisma.category.createManyAndReturn({
    data: [
      { companyId: company.id, type: CategoryType.EXPENSE, name: "Office rent", slug: "office-rent" },
      { companyId: company.id, type: CategoryType.EXPENSE, name: "Software subscriptions", slug: "software-subscriptions" },
      { companyId: company.id, type: CategoryType.EXPENSE, name: "Marketing", slug: "marketing" },
      { companyId: company.id, type: CategoryType.PURCHASE, name: "Equipment", slug: "equipment" },
      { companyId: company.id, type: CategoryType.INCOME, name: "Customer payments", slug: "customer-payments" },
      { companyId: company.id, type: CategoryType.INCOME, name: "Investor funding", slug: "investor-funding" },
      { companyId: company.id, type: CategoryType.INVESTMENT, name: "Deposits", slug: "deposits" },
    ],
  });
  const categoryBySlug = Object.fromEntries(categories.map((category) => [category.slug, category]));

  const [rentVendor, softwareVendor, laptopVendor, marketingVendor] = await Promise.all([
    prisma.vendor.create({ data: { companyId: company.id, name: "Riyadh Offices Co.", vatNumber: "300555555500003", email: "billing@riyadhoffices.sa" } }),
    prisma.vendor.create({ data: { companyId: company.id, name: "Cloud Stack Arabia", vatNumber: "300666666600003", email: "accounts@cloudstack.sa" } }),
    prisma.vendor.create({ data: { companyId: company.id, name: "Jarir Bookstore", vatNumber: "300777777700003", email: "b2b@jarir.com" } }),
    prisma.vendor.create({ data: { companyId: company.id, name: "Growth Riyadh Agency", vatNumber: "300888888800003", email: "finance@growthriyadh.sa" } }),
  ]);

  const customer = await prisma.customer.create({
    data: {
      companyId: company.id,
      name: "Najd Retail Trading",
      vatNumber: "300444444400003",
      email: "finance@najdretail.sa",
      address: "Olaya District, Riyadh",
    },
  });

  await prisma.transaction.create({
    data: {
      companyId: company.id,
      createdById: owner.id,
      bankAccountId: bankAccount.id,
      type: TransactionType.OPENING_BALANCE,
      direction: TransactionDirection.INFLOW,
      date: new Date("2026-01-01"),
      description: "Opening capital balance",
      amount: d(100000),
      totalAmount: d(100000),
      balanceAfter: d(100000),
      status: ApprovalStatus.APPROVED,
    },
  });

  const investorIncome = await prisma.income.create({
    data: {
      companyId: company.id,
      categoryId: categoryBySlug["investor-funding"].id,
      bankAccountId: bankAccount.id,
      createdById: owner.id,
      type: IncomeType.INVESTOR_FUNDING,
      date: new Date("2026-02-05"),
      source: "Seed investor wire transfer",
      amount: d(75000),
      vatApplicable: false,
      paymentMethod: PaymentMethod.BANK_TRANSFER,
      referenceNumber: "INV-SEED-2026-001",
      notes: "Investor funding for runway extension.",
    },
  });

  await prisma.transaction.create({
    data: {
      companyId: company.id,
      createdById: owner.id,
      bankAccountId: bankAccount.id,
      incomeId: investorIncome.id,
      type: TransactionType.INCOME,
      direction: TransactionDirection.INFLOW,
      date: investorIncome.date,
      description: investorIncome.source,
      amount: investorIncome.amount,
      totalAmount: investorIncome.amount,
      paymentMethod: investorIncome.paymentMethod,
      referenceNumber: investorIncome.referenceNumber,
      balanceAfter: d(175000),
    },
  });

  const invoice = await prisma.invoice.create({
    data: {
      companyId: company.id,
      customerId: customer.id,
      createdById: accountant.id,
      invoiceNumber: "INV-2026-0001",
      customerName: customer.name,
      customerVatNumber: customer.vatNumber,
      invoiceDate: new Date("2026-03-01"),
      dueDate: new Date("2026-03-15"),
      totalExcludingVat: d(25000),
      vatAmount: d(3750),
      totalIncludingVat: d(28750),
      paymentStatus: PaymentStatus.PAID,
      qrCodePayload: "zatca-placeholder:INV-2026-0001:28750.00:SAR",
      zatcaProfile: {
        readiness: "planned",
        requiredFutureWork: ["XML invoice", "TLV QR payload", "cryptographic stamp", "ZATCA API integration"],
      },
    },
  });

  await prisma.invoiceItem.create({
    data: {
      invoiceId: invoice.id,
      description: "Startup finance platform implementation sprint",
      quantity: d(1),
      unitPrice: d(25000),
      vatRate: d(15),
      totalExcludingVat: d(25000),
      vatAmount: d(3750),
      totalIncludingVat: d(28750),
    },
  });

  const customerPayment = await prisma.income.create({
    data: {
      companyId: company.id,
      customerId: customer.id,
      categoryId: categoryBySlug["customer-payments"].id,
      bankAccountId: bankAccount.id,
      createdById: accountant.id,
      type: IncomeType.CUSTOMER_PAYMENT,
      date: new Date("2026-03-14"),
      source: "Payment for INV-2026-0001",
      amount: d(28750),
      vatApplicable: true,
      vatAmount: d(3750),
      paymentMethod: PaymentMethod.BANK_TRANSFER,
      referenceNumber: "BANK-778812",
    },
  });

  await prisma.transaction.create({
    data: {
      companyId: company.id,
      createdById: accountant.id,
      bankAccountId: bankAccount.id,
      incomeId: customerPayment.id,
      invoiceId: invoice.id,
      type: TransactionType.INVOICE_PAYMENT,
      direction: TransactionDirection.INFLOW,
      date: customerPayment.date,
      description: customerPayment.source,
      amount: customerPayment.amount,
      vatAmount: customerPayment.vatAmount,
      totalAmount: customerPayment.amount,
      paymentMethod: customerPayment.paymentMethod,
      referenceNumber: customerPayment.referenceNumber,
      balanceAfter: d(203750),
    },
  });

  const rent = await prisma.expense.create({
    data: {
      companyId: company.id,
      vendorId: rentVendor.id,
      categoryId: categoryBySlug["office-rent"].id,
      paidFromBankAccountId: bankAccount.id,
      createdById: manager.id,
      date: new Date("2026-03-25"),
      vendorName: rentVendor.name,
      kind: ExpenseKind.RENT,
      amountExcludingVat: d(12000),
      vatAmount: d(1800),
      totalAmount: d(13800),
      paymentMethod: PaymentMethod.BANK_TRANSFER,
      recurring: true,
      approvalStatus: ApprovalStatus.APPROVED,
      referenceNumber: "RENT-MAR-2026",
    },
  });

  const software = await prisma.expense.create({
    data: {
      companyId: company.id,
      vendorId: softwareVendor.id,
      categoryId: categoryBySlug["software-subscriptions"].id,
      paidFromBankAccountId: bankAccount.id,
      createdById: accountant.id,
      date: new Date("2026-03-27"),
      vendorName: softwareVendor.name,
      kind: ExpenseKind.SOFTWARE_SUBSCRIPTIONS,
      amountExcludingVat: d(1800),
      vatAmount: d(270),
      totalAmount: d(2070),
      paymentMethod: PaymentMethod.CARD,
      recurring: true,
      approvalStatus: ApprovalStatus.APPROVED,
      referenceNumber: "SUB-2026-03",
    },
  });

  const marketing = await prisma.expense.create({
    data: {
      companyId: company.id,
      vendorId: marketingVendor.id,
      categoryId: categoryBySlug["marketing"].id,
      paidFromBankAccountId: bankAccount.id,
      createdById: manager.id,
      date: new Date("2026-04-03"),
      vendorName: marketingVendor.name,
      kind: ExpenseKind.MARKETING,
      amountExcludingVat: d(5000),
      vatAmount: d(750),
      totalAmount: d(5750),
      paymentMethod: PaymentMethod.BANK_TRANSFER,
      approvalStatus: ApprovalStatus.APPROVED,
      referenceNumber: "MKT-Q2-KICKOFF",
    },
  });

  const laptop = await prisma.purchase.create({
    data: {
      companyId: company.id,
      supplierId: laptopVendor.id,
      categoryId: categoryBySlug["equipment"].id,
      paidFromBankAccountId: bankAccount.id,
      createdById: manager.id,
      type: PurchaseType.EQUIPMENT,
      purchaseDate: new Date("2026-04-08"),
      itemService: "MacBook laptops for engineering team",
      quantity: d(3),
      unitPrice: d(6500),
      vatAmount: d(2925),
      totalAmount: d(22425),
      paymentStatus: PaymentStatus.PAID,
      depreciationFlag: true,
      approvalStatus: ApprovalStatus.APPROVED,
      referenceNumber: "JARIR-PO-2026-15",
    },
  });

  const transactions = [
    { expense: rent, description: "Office rent - March", balanceAfter: d(189950) },
    { expense: software, description: "Cloud software subscriptions", balanceAfter: d(187880) },
    { expense: marketing, description: "Q2 launch marketing campaign", balanceAfter: d(182130) },
  ];

  for (const item of transactions) {
    await prisma.transaction.create({
      data: {
        companyId: company.id,
        createdById: item.expense.createdById,
        bankAccountId: bankAccount.id,
        expenseId: item.expense.id,
        type: item.expense.kind === ExpenseKind.ADDITIONAL ? TransactionType.ADDITIONAL_EXPENSE : TransactionType.EXPENSE,
        direction: TransactionDirection.OUTFLOW,
        date: item.expense.date,
        description: item.description,
        amount: item.expense.amountExcludingVat,
        vatAmount: item.expense.vatAmount,
        totalAmount: item.expense.totalAmount,
        paymentMethod: item.expense.paymentMethod,
        referenceNumber: item.expense.referenceNumber,
        balanceAfter: item.balanceAfter,
      },
    });
  }

  await prisma.transaction.create({
    data: {
      companyId: company.id,
      createdById: manager.id,
      bankAccountId: bankAccount.id,
      purchaseId: laptop.id,
      type: TransactionType.PURCHASE,
      direction: TransactionDirection.OUTFLOW,
      date: laptop.purchaseDate,
      description: laptop.itemService,
      amount: d(19500),
      vatAmount: laptop.vatAmount,
      totalAmount: laptop.totalAmount,
      paymentMethod: PaymentMethod.BANK_TRANSFER,
      referenceNumber: laptop.referenceNumber,
      balanceAfter: d(159705),
    },
  });

  const investment = await prisma.investment.create({
    data: {
      companyId: company.id,
      createdById: owner.id,
      type: InvestmentType.DEPOSITS,
      amountInvested: d(15000),
      date: new Date("2026-04-18"),
      expectedReturn: d(750),
      riskLevel: RiskLevel.LOW,
      status: InvestmentStatus.ACTIVE,
      notes: "Short-term SAR deposit for idle cash.",
    },
  });

  await prisma.transaction.create({
    data: {
      companyId: company.id,
      createdById: owner.id,
      bankAccountId: bankAccount.id,
      investmentId: investment.id,
      type: TransactionType.INVESTMENT,
      direction: TransactionDirection.OUTFLOW,
      date: investment.date,
      description: "Short-term SAR deposit",
      amount: investment.amountInvested,
      totalAmount: investment.amountInvested,
      paymentMethod: PaymentMethod.BANK_TRANSFER,
      balanceAfter: d(144705),
    },
  });

  await prisma.approval.createMany({
    data: [
      { companyId: company.id, expenseId: rent.id, reviewerId: manager.id, action: ApprovalAction.REVIEWED, status: ApprovalStatus.REVIEWED, comments: "Lease amount matches contract." },
      { companyId: company.id, expenseId: rent.id, reviewerId: owner.id, action: ApprovalAction.APPROVED, status: ApprovalStatus.APPROVED, comments: "Approved for payment." },
      { companyId: company.id, purchaseId: laptop.id, reviewerId: manager.id, action: ApprovalAction.REVIEWED, status: ApprovalStatus.REVIEWED, comments: "Required for engineering onboarding." },
      { companyId: company.id, purchaseId: laptop.id, reviewerId: owner.id, action: ApprovalAction.APPROVED, status: ApprovalStatus.APPROVED, comments: "Approved as depreciable equipment." },
    ],
  });

  await prisma.vATReport.create({
    data: {
      companyId: company.id,
      periodStart: new Date("2026-01-01"),
      periodEnd: new Date("2026-03-31"),
      outputVat: d(3750),
      inputVat: d(2070),
      netVat: d(1680),
      status: VATReportStatus.READY,
    },
  });

  await prisma.auditLog.create({
    data: {
      companyId: company.id,
      userId: owner.id,
      action: AuditAction.CREATE,
      entityType: "SeedData",
      entityId: company.id,
      after: { message: "Saudi Startup Finance Manager sample data created" },
    },
  });

  console.log("Seed complete.");
  console.log("Login users: owner@smartuniit.com, shakeel.ali@smartuniit.com, m.jaweed@smartuniit.com, accountant@smartuniit.com, manager@smartuniit.com, viewer@smartuniit.com");
  console.log("Owner passwords: owner@smartuniit.com => Password123! | shakeel.ali@smartuniit.com, m.jaweed@smartuniit.com => P@ssw0rd1234@");
  console.log("Other passwords: accountant@smartuniit.com, manager@smartuniit.com, viewer@smartuniit.com => Password123!");
}

main()
  .catch((error) => {
    console.error(error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
    await pool.end();
  });
