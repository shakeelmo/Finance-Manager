"use client";

import { ModulePage } from "@/components/ModulePage";
import { approvalStatuses, paymentStatuses, purchaseTypes } from "@/components/options";
import { boolValue, numberValue, textValue } from "@/components/moduleHelpers";

export default function PurchasesPage() {
  return (
    <ModulePage
      title="Purchases"
      kicker="Assets, inventory, services"
      endpoint="/api/purchases"
      createLabel="Add purchase"
      uploadEntityType="PURCHASE"
      allowDelete
      filters={[
        { name: "type", label: "Purchase type", options: purchaseTypes },
        { name: "status", label: "Approval", options: approvalStatuses },
      ]}
      columns={[
        { key: "purchaseDate", label: "Date", date: true },
        { key: "itemService", label: "Item / service" },
        { key: "type", label: "Type" },
        { key: "quantity", label: "Qty" },
        { key: "unitPrice", label: "Unit", money: true },
        { key: "vatAmount", label: "VAT", money: true },
        { key: "totalAmount", label: "Total", money: true },
        { key: "paymentStatus", label: "Payment", status: true },
        { key: "approvalStatus", label: "Approval", status: true },
      ]}
      fields={[
        { name: "purchaseDate", label: "Purchase date", type: "date", required: true },
        { name: "itemService", label: "Item / service", required: true },
        { name: "type", label: "Type", type: "select", options: purchaseTypes, required: true },
        { name: "quantity", label: "Quantity", type: "number", required: true },
        { name: "unitPrice", label: "Unit price", type: "number", required: true },
        { name: "vatAmount", label: "VAT amount", type: "number" },
        { name: "totalAmount", label: "Total amount", type: "number", required: true },
        { name: "paymentStatus", label: "Payment status", type: "select", options: paymentStatuses, required: true },
        { name: "depreciationFlag", label: "Depreciable asset", type: "checkbox" },
        { name: "referenceNumber", label: "Reference number" },
      ]}
      transformSubmit={(values) => ({
        purchaseDate: textValue(values.purchaseDate),
        itemService: textValue(values.itemService),
        type: values.type,
        quantity: numberValue(values.quantity),
        unitPrice: numberValue(values.unitPrice),
        vatAmount: numberValue(values.vatAmount),
        totalAmount: numberValue(values.totalAmount),
        paymentStatus: values.paymentStatus,
        depreciationFlag: boolValue(values.depreciationFlag),
        referenceNumber: textValue(values.referenceNumber),
      })}
    />
  );
}
