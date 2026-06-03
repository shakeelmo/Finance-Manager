import { requireUser } from "@/lib/auth";
import { formatSAR } from "@/lib/format";
import { handleRouteError } from "@/lib/http";
import { prisma } from "@/lib/prisma";
import PDFDocument from "pdfkit";

export const runtime = "nodejs";

async function pdfBuffer(doc: PDFKit.PDFDocument) {
  const chunks: Buffer[] = [];
  return new Promise<Buffer>((resolve, reject) => {
    doc.on("data", (chunk) => chunks.push(Buffer.from(chunk)));
    doc.on("end", () => resolve(Buffer.concat(chunks)));
    doc.on("error", reject);
    doc.end();
  });
}

export async function GET(request: Request) {
  try {
    const user = await requireUser("reports:read");
    const url = new URL(request.url);
    const format = url.searchParams.get("format") ?? "csv";
    const reportId = url.searchParams.get("id");
    const report = reportId
      ? await prisma.vATReport.findFirst({ where: { id: reportId, companyId: user.companyId }, include: { company: true } })
      : await prisma.vATReport.findFirst({ where: { companyId: user.companyId }, include: { company: true }, orderBy: { periodStart: "desc" } });

    if (!report) {
      throw new Error("NOT_FOUND");
    }

    if (format === "pdf") {
      const doc = new PDFDocument({ size: "A4", margin: 48 });
      doc.fontSize(18).text("VAT Report", { align: "left" });
      doc.moveDown();
      doc.fontSize(11).text(report.company.name);
      doc.text(`VAT number: ${report.company.vatNumber}`);
      doc.text(`Period: ${report.periodStart.toISOString().slice(0, 10)} to ${report.periodEnd.toISOString().slice(0, 10)}`);
      doc.moveDown();
      doc.text(`Output VAT: ${formatSAR(report.outputVat)}`);
      doc.text(`Input VAT: ${formatSAR(report.inputVat)}`);
      doc.text(`Net VAT payable / receivable: ${formatSAR(report.netVat)}`);
      doc.moveDown();
      doc.fontSize(9).fillColor("#555").text("Generated for internal VAT review. Confirm filing requirements with your accountant before submission.");
      const buffer = await pdfBuffer(doc);

      return new Response(new Uint8Array(buffer), {
        headers: {
          "Content-Type": "application/pdf",
          "Content-Disposition": `attachment; filename="vat-report-${report.periodStart.toISOString().slice(0, 10)}.pdf"`,
        },
      });
    }

    const csv = [
      "company,vat_number,period_start,period_end,output_vat,input_vat,net_vat,status",
      [
        report.company.name,
        report.company.vatNumber,
        report.periodStart.toISOString().slice(0, 10),
        report.periodEnd.toISOString().slice(0, 10),
        report.outputVat,
        report.inputVat,
        report.netVat,
        report.status,
      ].join(","),
    ].join("\n");

    return new Response(csv, {
      headers: {
        "Content-Type": "text/csv",
        "Content-Disposition": `attachment; filename="vat-report-${report.periodStart.toISOString().slice(0, 10)}.csv"`,
      },
    });
  } catch (error) {
    return handleRouteError(error);
  }
}
