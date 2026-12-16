import { describe, expect, it } from "vitest";
import {
  installmentAmounts,
  invoiceItems,
  invoiceKeyFor,
  parseBRL,
  totalsByMember,
  usedLimitCents,
  type Purchase,
} from "@/lib/finance";

const buy = (over: Partial<Purchase>): Purchase => ({
  id: "x",
  memberId: "ana",
  description: "",
  amountCents: 10000,
  installments: 1,
  date: "2026-12-10",
  ...over,
});

describe("fatura do cartão", () => {
  it("puts a purchase up to the closing day in that month's invoice, later ones in the next", () => {
    expect(invoiceKeyFor("2026-12-25", 25)).toBe("2026-12");
    expect(invoiceKeyFor("2026-12-26", 25)).toBe("2027-01");
  });

  it("splits installments so they add up to the total", () => {
    expect(installmentAmounts(10000, 3)).toEqual([3334, 3333, 3333]);
  });

  it("spreads an installment purchase over the following invoices", () => {
    const purchases = [buy({ amountCents: 30000, installments: 3 })];
    expect(invoiceItems(purchases, 25, "2027-02")[0]).toMatchObject({ number: 3, of: 3, amountCents: 10000 });
    expect(invoiceItems(purchases, 25, "2027-03")).toEqual([]);
  });

  it("totals the invoice per family member", () => {
    const purchases = [
      buy({ id: "a", memberId: "ana", amountCents: 5000 }),
      buy({ id: "b", memberId: "ana", amountCents: 2500 }),
      buy({ id: "c", memberId: "carlos", amountCents: 9000 }),
    ];
    expect(totalsByMember(invoiceItems(purchases, 25, "2026-12"))).toEqual({ ana: 7500, carlos: 9000 });
  });

  it("counts open and future installments against the limit, not closed invoices", () => {
    const purchases = [
      buy({ id: "a", date: "2026-10-05", amountCents: 40000, installments: 4 }),
      buy({ id: "b", amountCents: 5000 }),
    ];
    // Oct and Nov installments are in closed invoices; Dec and Jan (2 x 100) remain, plus 50.
    expect(usedLimitCents(purchases, 25, "2026-12")).toBe(25000);
  });

  it("reads amounts typed the Brazilian way", () => {
    expect(parseBRL("1.234,56")).toBe(123456);
    expect(parseBRL("R$ 50")).toBe(5000);
    expect(parseBRL("abc")).toBeNull();
    expect(parseBRL("0")).toBeNull();
  });
});
