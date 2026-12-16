// Pure rules for the shared card: which invoice a purchase falls in, how
// installments are split and how much of the limit is taken. Money is in cents.

export type Member = { id: string; name: string; color: number };

export type Purchase = {
  id: string;
  memberId: string;
  description: string;
  amountCents: number;
  installments: number;
  /** YYYY-MM-DD, local date of the purchase */
  date: string;
};

export type CardSettings = { name: string; limitCents: number; closingDay: number };

export type InvoiceItem = {
  purchase: Purchase;
  number: number;
  of: number;
  amountCents: number;
};

export const MEMBER_COLORS = 6;
export const MAX_INSTALLMENTS = 12;

function parts(value: string): [number, number, number] {
  const p = value.split("-").map((n) => Number(n));
  return [p[0] ?? 0, p[1] ?? 1, p[2] ?? 1];
}

function toKey(year: number, month: number): string {
  return `${year}-${String(month).padStart(2, "0")}`;
}

export function addMonths(key: string, count: number): string {
  const [y, m] = parts(key);
  const index = y * 12 + (m - 1) + count;
  return toKey(Math.floor(index / 12), (index % 12) + 1);
}

/** Invoice (YYYY-MM, the month it closes) that a purchase made on `date` falls in. */
export function invoiceKeyFor(date: string, closingDay: number): string {
  const [y, m, d] = parts(date);
  const key = toKey(y, m);
  return d <= closingDay ? key : addMonths(key, 1);
}

/** Splits a total into equal installments; leftover cents go on the first one. */
export function installmentAmounts(totalCents: number, count: number): number[] {
  const n = Math.max(1, Math.floor(count));
  const base = Math.floor(totalCents / n);
  const first = totalCents - base * (n - 1);
  return Array.from({ length: n }, (_, i) => (i === 0 ? first : base));
}

function allItems(purchases: Purchase[], closingDay: number) {
  return purchases.flatMap((purchase) => {
    const first = invoiceKeyFor(purchase.date, closingDay);
    const amounts = installmentAmounts(purchase.amountCents, purchase.installments);
    return amounts.map((amountCents, i) => ({
      key: addMonths(first, i),
      item: { purchase, number: i + 1, of: amounts.length, amountCents } satisfies InvoiceItem,
    }));
  });
}

export function invoiceItems(
  purchases: Purchase[],
  closingDay: number,
  key: string,
): InvoiceItem[] {
  return allItems(purchases, closingDay)
    .filter((entry) => entry.key === key)
    .map((entry) => entry.item)
    .sort((a, b) => b.purchase.date.localeCompare(a.purchase.date));
}

export function totalsByMember(items: InvoiceItem[]): Record<string, number> {
  const totals: Record<string, number> = {};
  for (const item of items) {
    const id = item.purchase.memberId;
    totals[id] = (totals[id] ?? 0) + item.amountCents;
  }
  return totals;
}

export type InvoiceSummary = { key: string; totalCents: number; byMember: Record<string, number> };

/** One summary per invoice that has at least one installment, newest first. */
export function invoiceHistory(purchases: Purchase[], closingDay: number): InvoiceSummary[] {
  const summaries = new Map<string, InvoiceSummary>();
  for (const { key, item } of allItems(purchases, closingDay)) {
    const summary = summaries.get(key) ?? { key, totalCents: 0, byMember: {} };
    const id = item.purchase.memberId;
    summary.totalCents += item.amountCents;
    summary.byMember[id] = (summary.byMember[id] ?? 0) + item.amountCents;
    summaries.set(key, summary);
  }
  return [...summaries.values()].sort((a, b) => b.key.localeCompare(a.key));
}

/** Limit in use: every installment in the open invoice and the ones after it. */
export function usedLimitCents(
  purchases: Purchase[],
  closingDay: number,
  currentKey: string,
): number {
  return allItems(purchases, closingDay)
    .filter((entry) => entry.key >= currentKey)
    .reduce((sum, entry) => sum + entry.item.amountCents, 0);
}

const brl = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" });

export function formatBRL(cents: number): string {
  return brl.format(cents / 100);
}

/** Reads "1.234,56", "1234.56" or "50" as cents; null when it is not a positive amount. */
export function parseBRL(text: string): number | null {
  let clean = text.replace(/[R$\s]/g, "");
  if (clean.includes(",")) clean = clean.replace(/\./g, "").replace(",", ".");
  if (!/^\d+(\.\d+)?$/.test(clean)) return null;
  const cents = Math.round(Number(clean) * 100);
  return cents > 0 ? cents : null;
}

export function toISODate(date: Date): string {
  return `${toKey(date.getFullYear(), date.getMonth() + 1)}-${String(date.getDate()).padStart(2, "0")}`;
}

export function monthLabel(key: string): string {
  const [y, m] = parts(key);
  return new Intl.DateTimeFormat("pt-BR", { month: "long", year: "numeric" }).format(
    new Date(y, m - 1, 1),
  );
}

export function dayLabel(date: string): string {
  const [y, m, d] = parts(date);
  return new Intl.DateTimeFormat("pt-BR", { day: "2-digit", month: "short" }).format(
    new Date(y, m - 1, d),
  );
}

// Family access code: 8 characters without 0, O, 1 or I, so it is easy to read out loud.
const CODE_PATTERN = /^[A-HJ-NP-Z2-9]{8}$/;

export function normalizeCode(text: string): string {
  return text.toUpperCase().replace(/[^A-Z0-9]/g, "");
}

export function isValidCode(text: string): boolean {
  return CODE_PATTERN.test(normalizeCode(text));
}

/** "k7m29qxp" -> "K7M2-9QXP" */
export function formatCode(text: string): string {
  const code = normalizeCode(text);
  return code.length > 4 ? `${code.slice(0, 4)}-${code.slice(4)}` : code;
}
