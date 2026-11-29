export function normalizePhoneNumber(value: string): string | null {
  let digits = value.trim().replace(/\D/g, "");

  if (digits.startsWith("00")) {
    digits = digits.slice(2);
  } else if (digits.startsWith("0")) {
    digits = `27${digits.slice(1)}`;
  }

  return /^[1-9]\d{7,14}$/.test(digits) ? `+${digits}` : null;
}
