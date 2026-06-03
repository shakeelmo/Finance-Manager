import { ApprovalStatus, ExpenseKind } from "@/generated/prisma/client";
import { formatSAR } from "@/lib/format";
import { handleRouteError } from "@/lib/http";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/auth";
import fs from "node:fs";
import PDFDocument from "pdfkit";

export const runtime = "nodejs";

type ReportKind = "money_received" | "investments" | "salary_paid" | "expenses" | "purchases" | "cash_flow";
type ReportFormat = "csv" | "pdf";

const reportKinds: ReportKind[] = ["money_received", "investments", "salary_paid", "expenses", "purchases", "cash_flow"];

function parseDate(value: string | null, fallback?: Date) {
  if (!value) return fallback;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? fallback : date;
}

function csvCell(value: unknown) {
  const text = String(value ?? "");
  if (/[",\n]/.test(text)) {
    return `"${text.replaceAll('"', '""')}"`;
  }
  return text;
}

function csvFromRows(headers: string[], rows: Array<Array<unknown>>) {
  return [headers.map(csvCell).join(","), ...rows.map((row) => row.map(csvCell).join(","))].join("\n");
}

async function pdfBuffer(doc: PDFKit.PDFDocument) {
  const chunks: Buffer[] = [];
  return new Promise<Buffer>((resolve, reject) => {
    doc.on("data", (chunk) => chunks.push(Buffer.from(chunk)));
    doc.on("end", () => resolve(Buffer.concat(chunks)));
    doc.on("error", reject);
    doc.end();
  });
}

function resolvePdfFont() {
  const candidates = [
    process.env.PDF_FONT_PATH,
    "/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf",
    "/usr/share/fonts/truetype/liberation2/LiberationSans-Regular.ttf",
    "/System/Library/Fonts/Supplemental/Arial Unicode.ttf",
    "/System/Library/Fonts/Supplemental/Arial.ttf",
  ].filter((value): value is string => Boolean(value));

  return candidates.find((fontPath) => fs.existsSync(fontPath)) ?? null;
}

function dateLabel(date: Date) {
  return date.toISOString().slice(0, 10);
}

function titleFromKind(kind: ReportKind) {
  return kind.replaceAll("_", " ").replace(/\b\w/g, (char) => char.toUpperCase());
}

export async function GET(request: Request) {
  try {
    const user = await requireUser("reports:read");
    const url = new URL(request.url);
    const kind = (url.searchParams.get("kind") ?? "money_received") as ReportKind;
    const format = (url.searchParams.get("format") ?? "csv") as ReportFormat;
    const from = parseDate(url.searchParams.get("from"), new Date(new Date().getFullYear(), 0, 1))!;
    const to = parseDate(url.searchParams.get("to"), new Date())!;

    if (!reportKinds.includes(kind) || !["csv", "pdf"].includes(format)) {
      throw new Error("Validation failed");
    }

    const company = await prisma.company.findUnique({ where: { id: user.companyId } });
    if (!company) throw new Error("NOT_FOUND");

    let headers: string[] = [];
    let rows: Array<Array<unknown>> = [];

    if (kind === "money_received") {
      const items = await prisma.income.findMany({
        where: { companyId: user.companyId, date: { gte: from, lte: to } },
        orderBy: [{ date: "desc" }, { createdAt: "desc" }],
      });
      headers = ["Date", "Type", "Source", "Amount", "VAT Applicable", "VAT Amount", "Payment Method", "Reference", "Notes"];
      rows = items.map((item) => [
        dateLabel(item.date),
        item.type.replaceAll("_", " "),
        item.source,
        Number(item.amount),
        item.vatApplicable ? "Yes" : "No",
        Number(item.vatAmount),
        item.paymentMethod.replaceAll("_", " "),
        item.referenceNumber ?? "",
        item.notes ?? "",
      ]);
    }

    if (kind === "investments") {
      const items = await prisma.investment.findMany({
        where: { companyId: user.companyId, date: { gte: from, lte: to } },
        orderBy: [{ date: "desc" }, { createdAt: "desc" }],
      });
      headers = ["Date", "Type", "Description", "Amount Invested", "Expected Return", "Actual Return", "Risk", "Status"];
      rows = items.map((item) => [
        dateLabel(item.date),
        item.type.replaceAll("_", " "),
        item.notes ?? "",
        Number(item.amountInvested),
        item.expectedReturn ? Number(item.expectedReturn) : "",
        item.actualReturn ? Number(item.actualReturn) : "",
        item.riskLevel,
        item.status,
      ]);
    }

    if (kind === "salary_paid") {
      const items = await prisma.expense.findMany({
        where: {
          companyId: user.companyId,
          kind: ExpenseKind.SALARIES,
          approvalStatus: ApprovalStatus.APPROVED,
          date: { gte: from, lte: to },
        },
        orderBy: [{ date: "desc" }, { createdAt: "desc" }],
      });
      headers = ["Date", "Vendor / Employee", "Amount Ex VAT", "VAT Amount", "Total Amount", "Payment Method", "Reference", "Notes"];
      rows = items.map((item) => [
        dateLabel(item.date),
        item.vendorName,
        Number(item.amountExcludingVat),
        Number(item.vatAmount),
        Number(item.totalAmount),
        item.paymentMethod.replaceAll("_", " "),
        item.referenceNumber ?? "",
        item.notes ?? "",
      ]);
    }

    if (kind === "expenses") {
      const items = await prisma.expense.findMany({
        where: {
          companyId: user.companyId,
          approvalStatus: ApprovalStatus.APPROVED,
          date: { gte: from, lte: to },
        },
        orderBy: [{ date: "desc" }, { createdAt: "desc" }],
      });
      headers = ["Date", "Vendor", "Category", "Amount Ex VAT", "VAT Amount", "Total Amount", "Payment Method", "Reference", "Notes"];
      rows = items.map((item) => [
        dateLabel(item.date),
        item.vendorName,
        item.kind.replaceAll("_", " "),
        Number(item.amountExcludingVat),
        Number(item.vatAmount),
        Number(item.totalAmount),
        item.paymentMethod.replaceAll("_", " "),
        item.referenceNumber ?? "",
        item.notes ?? "",
      ]);
    }

    if (kind === "purchases") {
      const items = await prisma.purchase.findMany({
        where: {
          companyId: user.companyId,
          approvalStatus: ApprovalStatus.APPROVED,
          purchaseDate: { gte: from, lte: to },
        },
        orderBy: [{ purchaseDate: "desc" }, { createdAt: "desc" }],
      });
      headers = ["Purchase Date", "Type", "Item / Service", "Quantity", "Unit Price", "VAT Amount", "Total Amount", "Payment Status", "Reference", "Notes"];
      rows = items.map((item) => [
        dateLabel(item.purchaseDate),
        item.type.replaceAll("_", " "),
        item.itemService,
        Number(item.quantity),
        Number(item.unitPrice),
        Number(item.vatAmount),
        Number(item.totalAmount),
        item.paymentStatus.replaceAll("_", " "),
        item.referenceNumber ?? "",
        item.notes ?? "",
      ]);
    }

    if (kind === "cash_flow") {
      const items = await prisma.transaction.findMany({
        where: { companyId: user.companyId, date: { gte: from, lte: to } },
        orderBy: [{ date: "asc" }, { createdAt: "asc" }],
      });
      headers = ["Date", "Type", "Direction", "Description", "Amount", "VAT Amount", "Total Amount", "Balance After", "Status"];
      rows = items.map((item) => [
        dateLabel(item.date),
        item.type.replaceAll("_", " "),
        item.direction,
        item.description,
        Number(item.amount),
        item.vatAmount ? Number(item.vatAmount) : "",
        Number(item.totalAmount),
        Number(item.balanceAfter),
        item.status,
      ]);
    }

    if (format === "pdf") {
      const fontPath = resolvePdfFont();
      const doc = new PDFDocument({ size: "A4", margin: 40, ...(fontPath ? { font: fontPath } : {}) });

      if (fontPath) {
        doc.font(fontPath);
      }

      doc.fontSize(18).text(`${titleFromKind(kind)} Report`);
      doc.moveDown(0.4);
      doc.fontSize(11).text(company.name);
      doc.text(`Period: ${dateLabel(from)} to ${dateLabel(to)}`);
      doc.moveDown(0.8);

      if (rows.length === 0) {
        doc.fontSize(10).text("No records found for the selected period.");
      } else {
        doc.fontSize(9);
        rows.forEach((row, index) => {
          if (index > 0) doc.moveDown(0.6);
          row.forEach((value, cellIndex) => {
            const header = headers[cellIndex];
            const formatted =
              typeof value === "number" && /amount|vat|balance|price|return/i.test(header)
                ? formatSAR(value)
                : String(value || "-");
            doc.text(`${header}: ${formatted}`);
          });
          doc.moveDown(0.3);
          doc.strokeColor("#d4d4d8").moveTo(doc.x, doc.y).lineTo(555, doc.y).stroke();
        });
      }

      const buffer = await pdfBuffer(doc);
      return new Response(new Uint8Array(buffer), {
        headers: {
          "Content-Type": "application/pdf",
          "Content-Disposition": `attachment; filename="${kind}-${dateLabel(from)}-${dateLabel(to)}.pdf"`,
        },
      });
    }

    const csv = csvFromRows(headers, rows);
    return new Response(csv, {
      headers: {
        "Content-Type": "text/csv",
        "Content-Disposition": `attachment; filename="${kind}-${dateLabel(from)}-${dateLabel(to)}.csv"`,
      },
    });
  } catch (error) {
    return handleRouteError(error);
  }
}
