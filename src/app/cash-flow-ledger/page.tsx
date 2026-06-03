"use client";

import { ModulePage } from "@/components/ModulePage";
import { transactionTypes } from "@/components/options";

export default function CashFlowLedgerPage() {
  return (
    <ModulePage
      title="Cash Flow Ledger"
      kicker="Automatic postings"
      endpoint="/api/ledger"
      filters={[{ name: "type", label: "Transaction type", options: transactionTypes }]}
      columns={[
        { key: "date", label: "Date", date: true },
        { key: "type", label: "Type" },
        { key: "direction", label: "Direction" },
        { key: "description", label: "Description" },
        { key: "totalAmount", label: "Total", money: true },
        { key: "vatAmount", label: "VAT", money: true },
        { key: "balanceAfter", label: "Balance after", money: true },
        { key: "status", label: "Status", status: true },
      ]}
    />
  );
}
