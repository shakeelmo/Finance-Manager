import { requireUser } from "@/lib/auth";
import { formatSAR } from "@/lib/format";
import { handleRouteError } from "@/lib/http";
import { prisma } from "@/lib/prisma";
import fs from "node:fs";
import PDFDocument from "pdfkit";
import QRCode from "qrcode";

export const runtime = "nodejs";

type RouteContext = { params: Promise<{ id: string }> };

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

async function pdfBuffer(doc: PDFKit.PDFDocument) {
  const chunks: Buffer[] = [];
  return new Promise<Buffer>((resolve, reject) => {
    doc.on("data", (chunk) => chunks.push(Buffer.from(chunk)));
    doc.on("end", () => resolve(Buffer.concat(chunks)));
    doc.on("error", reject);
    doc.end();
  });
}

export async function GET(_: Request, context: RouteContext) {
  try {
    const user = await requireUser("finance:read");
    const { id } = await context.params;
    const invoice = await prisma.invoice.findFirst({
      where: { id, companyId: user.companyId },
      include: { company: true, customer: true, items: true },
    });

    if (!invoice) {
      throw new Error("NOT_FOUND");
    }

    const fontPath = resolvePdfFont();
    const doc = new PDFDocument({ size: "A4", margin: 42, ...(fontPath ? { font: fontPath } : {}) });

    if (fontPath) {
      doc.font(fontPath);
    }

    doc.fontSize(18).text("Tax Invoice", 42, 42);
    doc.fontSize(9).fillColor("#555").text("Arabic-ready layout structure / ZATCA future integration placeholder", 42, 66);
    doc.fillColor("#111").fontSize(11);
    doc.text(invoice.company.name, 42, 96);
    doc.text(`CR: ${invoice.company.crNumber}`);
    doc.text(`VAT: ${invoice.company.vatNumber}`);
    doc.text(invoice.company.address);

    doc.text(`Invoice number: ${invoice.invoiceNumber}`, 360, 96);
    doc.text(`Invoice date: ${invoice.invoiceDate.toISOString().slice(0, 10)}`, 360);
    doc.text(`Payment status: ${invoice.paymentStatus}`, 360);

    doc.moveDown(2);
    doc.fontSize(12).text("Bill to");
    doc.fontSize(10).text(invoice.customerName);
    if (invoice.customerVatNumber) doc.text(`Customer VAT: ${invoice.customerVatNumber}`);

    const tableTop = 220;
    doc.fontSize(9).fillColor("#666");
    doc.text("Description", 42, tableTop);
    doc.text("Qty", 260, tableTop, { width: 50, align: "right" });
    doc.text("Unit", 315, tableTop, { width: 70, align: "right" });
    doc.text("VAT", 390, tableTop, { width: 70, align: "right" });
    doc.text("Total", 465, tableTop, { width: 80, align: "right" });
    doc.moveTo(42, tableTop + 16).lineTo(545, tableTop + 16).strokeColor("#ddd").stroke();

    let y = tableTop + 28;
    doc.fillColor("#111");
    for (const item of invoice.items) {
      doc.text(item.description, 42, y, { width: 210 });
      doc.text(item.quantity.toString(), 260, y, { width: 50, align: "right" });
      doc.text(formatSAR(item.unitPrice), 315, y, { width: 70, align: "right" });
      doc.text(formatSAR(item.vatAmount), 390, y, { width: 70, align: "right" });
      doc.text(formatSAR(item.totalIncludingVat), 465, y, { width: 80, align: "right" });
      y += 28;
    }

    y += 12;
    doc.moveTo(315, y).lineTo(545, y).strokeColor("#ddd").stroke();
    y += 12;
    doc.text("Total excluding VAT", 360, y, { width: 100 });
    doc.text(formatSAR(invoice.totalExcludingVat), 465, y, { width: 80, align: "right" });
    y += 18;
    doc.text("VAT 15%", 360, y, { width: 100 });
    doc.text(formatSAR(invoice.vatAmount), 465, y, { width: 80, align: "right" });
    y += 18;
    doc.fontSize(12).text("Total including VAT", 360, y, { width: 120 });
    doc.text(formatSAR(invoice.totalIncludingVat), 465, y, { width: 80, align: "right" });

    const qrPayload = invoice.qrCodePayload ?? `zatca-placeholder:${invoice.invoiceNumber}`;
    const qrBuffer = await QRCode.toBuffer(qrPayload, { width: 120, margin: 1 });
    doc.image(qrBuffer, 42, y + 24, { width: 96, height: 96 });
    doc.fontSize(8).fillColor("#666").text("QR placeholder. Not a ZATCA-compliant TLV QR.", 42, y + 126, { width: 200 });
    doc.text("Future ZATCA module required: XML invoice, TLV QR, cryptographic stamp, clearance/reporting API integration.", 42, y + 144, { width: 500 });

    const buffer = await pdfBuffer(doc);
    return new Response(new Uint8Array(buffer), {
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `attachment; filename="${invoice.invoiceNumber}.pdf"`,
      },
    });
  } catch (error) {
    return handleRouteError(error);
  }
}
