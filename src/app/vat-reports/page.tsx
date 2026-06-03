"use client";

import { ModulePage } from "@/components/ModulePage";
import { textValue } from "@/components/moduleHelpers";

export default function VATReportsPage() {
  return (
    <ModulePage
      title="VAT Reports"
      kicker="Saudi VAT"
      endpoint="/api/vat-reports"
      createLabel="Generate VAT report"
      pdfPath={(row) => `/api/vat-reports/export?id=${row.id}&format=pdf`}
      columns={[
        { key: "periodStart", label: "From", date: true },
        { key: "periodEnd", label: "To", date: true },
        { key: "outputVat", label: "Output VAT", money: true },
        { key: "inputVat", label: "Input VAT", money: true },
        { key: "netVat", label: "Net VAT", money: true },
        { key: "status", label: "Status", status: true },
      ]}
      fields={[
        { name: "periodStart", label: "Period start", type: "date", required: true },
        { name: "periodEnd", label: "Period end", type: "date", required: true },
      ]}
      transformSubmit={(values) => ({
        periodStart: textValue(values.periodStart),
        periodEnd: textValue(values.periodEnd),
      })}
    />
  );
}
