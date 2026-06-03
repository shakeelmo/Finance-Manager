import { AuditAction } from "@/generated/prisma/client";
import { requireUser } from "@/lib/auth";
import { asDecimal, Decimal } from "@/lib/decimal";
import { writeAuditLog } from "@/lib/finance";
import { apiOk, dateRangeFromSearchParams, handleRouteError, pageFromSearchParams, readJson } from "@/lib/http";
import { prisma } from "@/lib/prisma";
import { invoiceSchema } from "@/lib/validation";

function invoiceTotals(items: Array<{ quantity: number; unitPrice: number; vatRate: number }>) {
  return items.reduce(
    (total, item) => {
      const excludingVat = asDecimal(item.quantity).mul(item.unitPrice);
      const vatAmount = excludingVat.mul(item.vatRate).div(100);
      return {
        excludingVat: total.excludingVat.plus(excludingVat),
        vatAmount: total.vatAmount.plus(vatAmount),
      };
    },
    { excludingVat: new Decimal(0), vatAmount: new Decimal(0) },
  );
}

export async function GET(request: Request) {
  try {
    const user = await requireUser("finance:read");
    const url = new URL(request.url);
    const { skip, take, page, pageSize } = pageFromSearchParams(url.searchParams);
    const q = url.searchParams.get("q");
    const status = url.searchParams.get("status");
    const date = dateRangeFromSearchParams(url.searchParams);
    const where = {
      companyId: user.companyId,
      ...(status ? { paymentStatus: status as never } : {}),
      ...(date ? { invoiceDate: date } : {}),
      ...(q
        ? {
            OR: [
              { invoiceNumber: { contains: q, mode: "insensitive" as const } },
              { customerName: { contains: q, mode: "insensitive" as const } },
              { customerVatNumber: { contains: q, mode: "insensitive" as const } },
            ],
          }
        : {}),
    };

    const [items, total] = await Promise.all([
      prisma.invoice.findMany({
        where,
        include: { customer: true, items: true, transaction: true },
        orderBy: { invoiceDate: "desc" },
        skip,
        take,
      }),
      prisma.invoice.count({ where }),
    ]);

    return apiOk({ items, pagination: { page, pageSize, total } });
  } catch (error) {
    return handleRouteError(error);
  }
}

export async function POST(request: Request) {
  try {
    const user = await requireUser("finance:create");
    const input = await readJson(request, invoiceSchema);
    const totals = invoiceTotals(input.items);
    const totalIncludingVat = totals.excludingVat.plus(totals.vatAmount);

    const invoice = await prisma.invoice.create({
      data: {
        companyId: user.companyId,
        customerId: input.customerId,
        createdById: user.id,
        invoiceNumber: input.invoiceNumber,
        customerName: input.customerName,
        customerVatNumber: input.customerVatNumber,
        invoiceDate: input.invoiceDate,
        dueDate: input.dueDate,
        totalExcludingVat: totals.excludingVat,
        vatAmount: totals.vatAmount,
        totalIncludingVat,
        paymentStatus: input.paymentStatus,
        notes: input.notes,
        qrCodePayload: `zatca-placeholder:${input.invoiceNumber}:${totalIncludingVat.toFixed(2)}:SAR`,
        zatcaProfile: {
          readiness: "future-integration",
          implemented: ["invoice totals", "VAT fields", "Arabic-ready layout flag", "QR placeholder"],
          notImplemented: ["ZATCA XML", "TLV QR encoding", "cryptographic stamp", "ZATCA API integration"],
        },
        items: {
          create: input.items.map((item) => {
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
      },
      include: { items: true, customer: true },
    });

    await writeAuditLog({ user, action: AuditAction.CREATE, entityType: "Invoice", entityId: invoice.id, after: invoice, request });
    return apiOk({ invoice }, { status: 201 });
  } catch (error) {
    return handleRouteError(error);
  }
}
