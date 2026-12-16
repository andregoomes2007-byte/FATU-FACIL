import { QueryClient } from "@tanstack/react-query";
import { createRouter, rootRouteId } from "@tanstack/react-router";
import { describe, expect, it } from "vitest";
import { invoiceHistory, type Purchase } from "@/lib/finance";
import { routeTree } from "@/routeTree.gen";

const buy = (over: Partial<Purchase>): Purchase => ({
  id: "x",
  memberId: "ana",
  description: "",
  amountCents: 10000,
  installments: 1,
  date: "2026-12-10",
  ...over,
});

describe("histórico de faturas", () => {
  it("lists every month with installments, newest first, with totals per person", () => {
    const history = invoiceHistory(
      [
        buy({ id: "a", date: "2026-10-05", amountCents: 5000 }),
        buy({ id: "b", memberId: "leo", date: "2026-11-05", amountCents: 9000, installments: 3 }),
        buy({ id: "c", date: "2026-11-30", amountCents: 2000 }),
      ],
      25,
    );
    expect(history.map((h) => h.key)).toEqual(["2027-01", "2026-12", "2026-11", "2026-10"]);
    expect(history.find((h) => h.key === "2026-12")?.totalCents).toBe(3000 + 2000);
    expect(history.find((h) => h.key === "2026-12")?.byMember).toEqual({ ana: 2000, leo: 3000 });
  });

  it("is empty without purchases", () => {
    expect(invoiceHistory([], 25)).toEqual([]);
  });

  it("has a page for /historico", () => {
    const router = createRouter({ routeTree, context: { queryClient: new QueryClient() } });
    expect(router.matchRoutes("/historico").at(-1)?.routeId).not.toBe(rootRouteId);
  });
});
