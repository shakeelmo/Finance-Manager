"use client";

import { ModulePage } from "@/components/ModulePage";
import { approvalStatuses, expenseKinds, paymentMethods } from "@/components/options";
import { boolValue, numberValue, textValue } from "@/components/moduleHelpers";

export default function ExpensesPage() {
  return (
    <ModulePage
      title="Expenses"
      kicker="Operating spend"
      endpoint="/api/expenses"
      createLabel="Add expense"
      uploadEntityType="EXPENSE"
      allowDelete
      filters={[
        { name: "kind", label: "Category", options: expenseKinds },
        { name: "status", label: "Approval", options: approvalStatuses },
      ]}
      columns={[
        { key: "date", label: "Date", date: true },
        { key: "vendorName", label: "Vendor" },
        { key: "kind", label: "Category" },
        { key: "amountExcludingVat", label: "Ex VAT", money: true },
        { key: "vatAmount", label: "VAT", money: true },
        { key: "totalAmount", label: "Total", money: true },
        { key: "approvalStatus", label: "Status", status: true },
      ]}
      fields={[
        { name: "date", label: "Date", type: "date", required: true },
        { name: "vendorName", label: "Vendor", required: true },
        { name: "kind", label: "Category", type: "select", options: expenseKinds, required: true },
        { name: "amountExcludingVat", label: "Amount excluding VAT", type: "number", required: true },
        { name: "vatAmount", label: "VAT amount", type: "number" },
        { name: "totalAmount", label: "Total amount", type: "number", required: true },
        { name: "paymentMethod", label: "Payment method", type: "select", options: paymentMethods, required: true },
        { name: "recurring", label: "Recurring", type: "checkbox" },
        { name: "referenceNumber", label: "Reference number" },
        { name: "notes", label: "Notes", type: "textarea" },
      ]}
      transformSubmit={(values) => ({
        date: textValue(values.date),
        vendorName: textValue(values.vendorName),
        kind: values.kind,
        amountExcludingVat: numberValue(values.amountExcludingVat),
        vatAmount: numberValue(values.vatAmount),
        totalAmount: numberValue(values.totalAmount),
        paymentMethod: values.paymentMethod,
        recurring: boolValue(values.recurring),
        referenceNumber: textValue(values.referenceNumber),
        notes: textValue(values.notes),
      })}
    />
  );
}
