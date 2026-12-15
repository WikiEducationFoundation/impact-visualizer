function formatShortDate(value: string | number | Date): string {
  return new Date(value).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

function toIsoDate(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

function parseIsoDate(value: string): Date {
  const [year, month, day] = value.split("-").map(Number);
  return new Date(year, month - 1, day);
}

function formatIsoDate(value: string): string {
  return formatShortDate(parseIsoDate(value));
}

function todayIsoDate(): string {
  return toIsoDate(new Date());
}

function shiftIsoDate(
  value: string,
  { days = 0, years = 0 }: { days?: number; years?: number },
): string {
  const date = parseIsoDate(value);
  date.setFullYear(date.getFullYear() + years);
  date.setDate(date.getDate() + days);
  return toIsoDate(date);
}

function isIsoDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  return toIsoDate(parseIsoDate(value)) === value;
}

export {
  formatShortDate,
  formatIsoDate,
  isIsoDate,
  parseIsoDate,
  shiftIsoDate,
  todayIsoDate,
  toIsoDate,
};
