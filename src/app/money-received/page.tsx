"use client";

import { ModulePage } from "@/components/ModulePage";
import { incomeTypes, paymentMethods } from "@/components/options";
import { boolValue, numberValue, textValue } from "@/components/moduleHelpers";

export default function MoneyReceivedPage() {
  return (
    <ModulePage
      title="Money Received"
      kicker="Inflows"
      endpoint="/api/incomes"
      createLabel="Add money received"
      uploadEntityType="INCOME"
      allowDelete
      filters={[{ name: "type", label: "Income type", options: incomeTypes }]}
      columns={[
        { key: "date", label: "Date", date: true },
        { key: "source", label: "Source" },
        { key: "type", label: "Type" },
        { key: "amount", label: "Amount", money: true },
        { key: "vatAmount", label: "VAT", money: true },
        { key: "paymentMethod", label: "Method" },
        { key: "bankAccount.name", label: "Bank account" },
        { key: "referenceNumber", label: "Reference" },
      ]}
      fields={[
        { name: "date", label: "Date", type: "date", required: true },
        { name: "source", label: "Source", required: true },
        { name: "type", label: "Type", type: "select", options: incomeTypes, required: true },
        { name: "amount", label: "Amount", type: "number", required: true },
        { name: "vatApplicable", label: "VAT applicable", type: "checkbox" },
        { name: "vatAmount", label: "VAT amount", type: "number" },
        { name: "paymentMethod", label: "Payment method", type: "select", options: paymentMethods, required: true },
        { name: "referenceNumber", label: "Reference number" },
        { name: "notes", label: "Notes", type: "textarea" },
      ]}
      transformSubmit={(values) => ({
        date: textValue(values.date),
        source: textValue(values.source),
        type: values.type,
        amount: numberValue(values.amount),
        vatApplicable: boolValue(values.vatApplicable),
        vatAmount: numberValue(values.vatAmount),
        paymentMethod: values.paymentMethod,
        referenceNumber: textValue(values.referenceNumber),
        notes: textValue(values.notes),
      })}
    />
  );
}
