"use client";

import { ModulePage } from "@/components/ModulePage";
import { investmentStatuses, investmentTypes, riskLevels } from "@/components/options";
import { numberValue, optionalNumber, textValue } from "@/components/moduleHelpers";

export default function InvestmentsPage() {
  return (
    <ModulePage
      title="Investments"
      kicker="Company investments"
      endpoint="/api/investments"
      createLabel="Add investment"
      uploadEntityType="INVESTMENT"
      allowDelete
      filters={[
        { name: "type", label: "Investment type", options: investmentTypes },
        { name: "status", label: "Status", options: investmentStatuses },
      ]}
      columns={[
        { key: "date", label: "Date", date: true },
        { key: "type", label: "Type" },
        { key: "notes", label: "Description" },
        { key: "amountInvested", label: "Amount", money: true },
        { key: "expectedReturn", label: "Expected", money: true },
        { key: "actualReturn", label: "Actual", money: true },
        { key: "riskLevel", label: "Risk" },
        { key: "status", label: "Status", status: true },
      ]}
      fields={[
        { name: "date", label: "Date", type: "date", required: true },
        { name: "type", label: "Type", type: "select", options: investmentTypes, required: true },
        { name: "amountInvested", label: "Amount invested", type: "number", required: true },
        { name: "expectedReturn", label: "Expected return", type: "number" },
        { name: "actualReturn", label: "Actual return", type: "number" },
        { name: "riskLevel", label: "Risk level", type: "select", options: riskLevels, required: true },
        { name: "status", label: "Status", type: "select", options: investmentStatuses, required: true },
        { name: "notes", label: "Description", type: "textarea" },
      ]}
      transformSubmit={(values) => ({
        date: textValue(values.date),
        type: values.type,
        amountInvested: numberValue(values.amountInvested),
        expectedReturn: optionalNumber(values.expectedReturn),
        actualReturn: optionalNumber(values.actualReturn),
        riskLevel: values.riskLevel,
        status: values.status,
        notes: textValue(values.notes),
      })}
    />
  );
}
