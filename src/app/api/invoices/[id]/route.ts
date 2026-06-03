import { AuditAction } from "@/generated/prisma/client";
import { requireUser } from "@/lib/auth";
import { asDecimal, Decimal } from "@/lib/decimal";
import { deleteLinkedTransactions, isOwnerAdmin, writeAuditLog } from "@/lib/finance";
import { apiError, apiOk, handleRouteError, readJson } from "@/lib/http";
import { prisma } from "@/lib/prisma";
import { invoiceSchema } from "@/lib/validation";

type RouteContext = { params: Promise<{ id: string }> };

function totals(items: Array<{ quantity: number; unitPrice: number; vatRate: number }>) {
  return items.reduce(
    (total, item) => {
      const totalExcludingVat = asDecimal(item.quantity).mul(item.unitPrice);
      const vatAmount = totalExcludingVat.mul(item.vatRate).div(100);
      return {
        totalExcludingVat: total.totalExcludingVat.plus(totalExcludingVat),
        vatAmount: total.vatAmount.plus(vatAmount),
      };
    },
    { totalExcludingVat: new Decimal(0), vatAmount: new Decimal(0) },
  );
}

export async function GET(_: Request, context: RouteContext) {
  try {
    const user = await requireUser("finance:read");
    const { id } = await context.params;
    const invoice = await prisma.invoice.findFirst({
      where: { id, companyId: user.companyId },
      include: { customer: true, items: true, transaction: true, attachments: true },
    });

    if (!invoice) throw new Error("NOT_FOUND");
    return apiOk({ invoice });
  } catch (error) {
    return handleRouteError(error);
  }
}

export async function PATCH(request: Request, context: RouteContext) {
  try {
    const user = await requireUser("finance:update");
    const { id } = await context.params;
    const before = await prisma.invoice.findFirst({
      where: { id, companyId: user.companyId },
      include: { items: true, transaction: true },
    });

    if (!before) throw new Error("NOT_FOUND");
    if (before.transaction) return apiError("Paid/posted invoices cannot be edited. Create a credit/reversal entry instead.", 409);

    const input = await readJson(request, invoiceSchema.partial());
    const itemTotals = input.items ? totals(input.items) : undefined;
    const totalIncludingVat = itemTotals ? itemTotals.totalExcludingVat.plus(itemTotals.vatAmount) : undefined;

    const invoice = await prisma.$transaction(async (db) => {
      if (input.items) {
        await db.invoiceItem.deleteMany({ where: { invoiceId: id } });
      }

      return db.invoice.update({
        where: { id },
        data: {
          customerId: input.customerId,
          invoiceNumber: input.invoiceNumber,
          customerName: input.customerName,
          customerVatNumber: input.customerVatNumber,
          invoiceDate: input.invoiceDate,
          dueDate: input.dueDate,
          paymentStatus: input.paymentStatus,
          notes: input.notes,
          ...(itemTotals
            ? {
                totalExcludingVat: itemTotals.totalExcludingVat,
                vatAmount: itemTotals.vatAmount,
                totalIncludingVat,
                items: {
                  create: input.items?.map((item) => {
                    const totalExcludingVat = asDecimal(item.quantity).mul(item.unitPrice);
                    const vatAmount = totalExcludingVat.mul(item.vatRate).div(100);
                    return {
                      description: item.description,
                      quantity: item.quantity,
                      unitPrice: item.unitPrice,
                      vatRate: item.vatRate,
                      totalExcludingVat,
                      vatAmount,
                      totalIncludingVat: totalExcludingVat.plus(vatAmount),
                    };
                  }),
                },
              }
            : {}),
        },
        include: { items: true, customer: true },
      });
    });

    await writeAuditLog({ user, action: AuditAction.UPDATE, entityType: "Invoice", entityId: id, before, after: invoice, request });
    return apiOk({ invoice });
  } catch (error) {
    return handleRouteError(error);
  }
}

export async function DELETE(request: Request, context: RouteContext) {
  try {
    const user = await requireUser("finance:update");
    const { id } = await context.params;
    const before = await prisma.invoice.findFirst({ where: { id, companyId: user.companyId }, include: { transaction: true } });
    if (!before) throw new Error("NOT_FOUND");
    const ownerOverride = Boolean(before.transaction) && isOwnerAdmin(user);

    if (before.transaction && !ownerOverride) {
      return apiError("Posted invoices cannot be deleted. Create a credit/reversal entry instead.", 409);
    }

    const auditAfter = await prisma.$transaction(async (db) => {
      const deletedTransactionIds = before.transaction ? await deleteLinkedTransactions(db as typeof prisma, user.companyId, before.transaction.id) : [];
      await db.attachment.deleteMany({ where: { invoiceId: id } });
      await db.invoice.delete({ where: { id } });

      return {
        deleted: true,
        ownerOverride,
        deletedTransactionIds,
      };
    });

    await writeAuditLog({ user, action: AuditAction.DELETE, entityType: "Invoice", entityId: id, before, after: auditAfter, request });
    return apiOk({ ok: true });
  } catch (error) {
    return handleRouteError(error);
  }
}
