export function textValue(value: string | boolean) {
  const stringValue = String(value ?? "").trim();
  return stringValue.length ? stringValue : undefined;
}

export function numberValue(value: string | boolean) {
  const stringValue = String(value ?? "").trim();
  return stringValue.length ? Number(stringValue) : 0;
}

export function optionalNumber(value: string | boolean) {
  const stringValue = String(value ?? "").trim();
  return stringValue.length ? Number(stringValue) : undefined;
}

export function boolValue(value: string | boolean) {
  return value === true || value === "true" || value === "on";
}
