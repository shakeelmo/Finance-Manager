import { ApprovalAction, ApprovalStatus, AttachmentReviewStatus, CategoryType, ExpenseKind, IncomeType, InvestmentStatus, InvestmentType, PaymentMethod, PaymentStatus, PurchaseType, RiskLevel, Role } from "@/generated/prisma/client";
import { z } from "zod";

const enumValues = <T extends Record<string, string>>(input: T) =>
  Object.values(input) as [T[keyof T], ...T[keyof T][]];

const money = z.coerce.number().finite().nonnegative();
const optionalString = z.string().trim().optional().nullable();

export const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(8),
});

export const userCreateSchema = z.object({
  name: z.string().min(2),
  email: z.string().email(),
  role: z.enum(enumValues(Role)),
  password: z.string().min(8),
});

export const userUpdateSchema = z.object({
  name: z.string().min(2).optional(),
  role: z.enum(enumValues(Role)).optional(),
  isActive: z.coerce.boolean().optional(),
  password: z.string().min(8).optional(),
});

export const companySchema = z.object({
  name: z.string().min(2),
  crNumber: z.string().min(5),
  vatNumber: z.string().min(10),
  address: z.string().min(5),
  openingCapital: money,
  fiscalYearStart: z.coerce.date(),
  defaultVatRate: z.coerce.number().min(0).max(100).default(15),
});

export const incomeSchema = z.object({
  customerId: optionalString,
  categoryId: optionalString,
  bankAccountId: optionalString,
  type: z.enum(enumValues(IncomeType)),
  date: z.coerce.date(),
  source: z.string().min(2),
  amount: money,
  vatApplicable: z.coerce.boolean().default(false),
  vatAmount: money.default(0),
  paymentMethod: z.enum(enumValues(PaymentMethod)),
  referenceNumber: optionalString,
  notes: optionalString,
});

export const expenseSchema = z.object({
  vendorId: optionalString,
  categoryId: optionalString,
  paidFromBankAccountId: optionalString,
  date: z.coerce.date(),
  vendorName: z.string().min(2),
  kind: z.enum(enumValues(ExpenseKind)),
  amountExcludingVat: money,
  vatAmount: money.default(0),
  totalAmount: money,
  paymentMethod: z.enum(enumValues(PaymentMethod)),
  recurring: z.coerce.boolean().default(false),
  approvalStatus: z.enum(enumValues(ApprovalStatus)).default(ApprovalStatus.PENDING),
  referenceNumber: optionalString,
  notes: optionalString,
});

export const purchaseSchema = z.object({
  supplierId: optionalString,
  categoryId: optionalString,
  paidFromBankAccountId: optionalString,
  type: z.enum(enumValues(PurchaseType)),
  purchaseDate: z.coerce.date(),
  itemService: z.string().min(2),
  quantity: money.default(1),
  unitPrice: money,
  vatAmount: money.default(0),
  totalAmount: money,
  paymentStatus: z.enum(enumValues(PaymentStatus)).default(PaymentStatus.UNPAID),
  depreciationFlag: z.coerce.boolean().default(false),
  approvalStatus: z.enum(enumValues(ApprovalStatus)).default(ApprovalStatus.PENDING),
  referenceNumber: optionalString,
  notes: optionalString,
});

export const investmentSchema = z.object({
  type: z.enum(enumValues(InvestmentType)),
  amountInvested: money,
  date: z.coerce.date(),
  expectedReturn: money.optional().nullable(),
  actualReturn: money.optional().nullable(),
  riskLevel: z.enum(enumValues(RiskLevel)),
  status: z.enum(enumValues(InvestmentStatus)).default(InvestmentStatus.ACTIVE),
  notes: optionalString,
});

export const invoiceItemSchema = z.object({
  description: z.string().min(2),
  quantity: money.default(1),
  unitPrice: money,
  vatRate: z.coerce.number().min(0).max(100).default(15),
});

export const invoiceSchema = z.object({
  customerId: optionalString,
  invoiceNumber: z.string().min(3),
  customerName: z.string().min(2),
  customerVatNumber: optionalString,
  invoiceDate: z.coerce.date(),
  dueDate: z.coerce.date().optional().nullable(),
  paymentStatus: z.enum(enumValues(PaymentStatus)).default(PaymentStatus.UNPAID),
  notes: optionalString,
  items: z.array(invoiceItemSchema).min(1),
});

export const approvalSchema = z.object({
  expenseId: optionalString,
  purchaseId: optionalString,
  action: z.enum(enumValues(ApprovalAction)),
  status: z.enum(enumValues(ApprovalStatus)),
  comments: optionalString,
}).refine((value) => Boolean(value.expenseId || value.purchaseId), {
  message: "expenseId or purchaseId is required",
});

export const vendorSchema = z.object({
  name: z.string().min(2),
  vatNumber: optionalString,
  crNumber: optionalString,
  email: z.string().email().optional().nullable(),
  phone: optionalString,
  address: optionalString,
});

export const customerSchema = vendorSchema;

export const categorySchema = z.object({
  type: z.enum(enumValues(CategoryType)),
  name: z.string().min(2),
  slug: z.string().min(2),
  vatRate: z.coerce.number().min(0).max(100).default(15),
  isActive: z.coerce.boolean().default(true),
});

export const vatReportSchema = z.object({
  periodStart: z.coerce.date(),
  periodEnd: z.coerce.date(),
});

export const attachmentReviewSchema = z.object({
  reviewStatus: z.enum(enumValues(AttachmentReviewStatus)),
  reviewNotes: optionalString,
});
