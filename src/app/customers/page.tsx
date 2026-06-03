"use client";

import { ModulePage } from "@/components/ModulePage";
import { textValue } from "@/components/moduleHelpers";

export default function CustomersPage() {
  return (
    <ModulePage
      title="Customers"
      kicker="Receivables"
      endpoint="/api/customers"
      createLabel="Add customer"
      allowDelete
      columns={[
        { key: "name", label: "Name" },
        { key: "vatNumber", label: "VAT number" },
        { key: "crNumber", label: "CR number" },
        { key: "email", label: "Email" },
        { key: "phone", label: "Phone" },
      ]}
      fields={[
        { name: "name", label: "Name", required: true },
        { name: "vatNumber", label: "VAT number" },
        { name: "crNumber", label: "CR number" },
        { name: "email", label: "Email" },
        { name: "phone", label: "Phone" },
        { name: "address", label: "Address", type: "textarea" },
      ]}
      transformSubmit={(values) => ({
        name: textValue(values.name),
        vatNumber: textValue(values.vatNumber),
        crNumber: textValue(values.crNumber),
        email: textValue(values.email),
        phone: textValue(values.phone),
        address: textValue(values.address),
      })}
    />
  );
}
