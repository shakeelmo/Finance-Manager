export const SAR = new Intl.NumberFormat("en-SA", {
  style: "currency",
  currency: "SAR",
  maximumFractionDigits: 2,
});

export function toMoneyNumber(value: unknown) {
  if (value && typeof value === "object" && "toNumber" in value && typeof value.toNumber === "function") {
    return value.toNumber();
  }

  if (typeof value === "string" || typeof value === "number") {
    return Number(value);
  }

  return 0;
}

export function formatSAR(value: unknown) {
  return SAR.format(toMoneyNumber(value));
}

export function titleize(value: string) {
  return value
    .toLowerCase()
    .split("_")
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(" ");
}
