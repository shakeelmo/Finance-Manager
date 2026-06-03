import { Prisma } from "@/generated/prisma/client";

export const Decimal = Prisma.Decimal;
export type Decimal = Prisma.Decimal;

export function asDecimal(value: string | number | Decimal | null | undefined) {
  if (value instanceof Decimal) {
    return value;
  }

  return new Decimal(value ?? 0);
}
