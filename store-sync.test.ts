import { beforeEach, describe, expect, it, vi } from "vitest";

const cloud = vi.hoisted(() => ({
  cloudEnabled: true,
  isInvalidCode: (e: unknown) => e instanceof Error && e.message.includes("codigo_invalido"),
  createFamily: vi.fn(async () => "K7M29QXP"),
  fetchFamily: vi.fn(),
  updateCard: vi.fn(async () => undefined),
  addMember: vi.fn(async () => undefined),
  removeMember: vi.fn(async () => undefined),
  addPurchase: vi.fn(async () => undefined),
  removePurchase: vi.fn(async () => undefined),
}));
vi.mock("@/lib/cloud", () => cloud);

const family = {
  card: { name: "Casa", limitCents: 500000, closingDay: 10 },
  members: [{ id: "6f1c0e0a-0000-4000-8000-000000000001", name: "Bia", color: 1 }],
  purchases: [],
};

async function freshStore() {
  vi.resetModules();
  return await import("@/lib/store");
}

beforeEach(() => {
  window.localStorage.clear();
  Object.values(cloud).forEach((v) => typeof v === "function" && "mockClear" in v && v.mockClear());
  cloud.fetchFamily.mockResolvedValue(family);
});

describe("family sync", () => {
  it("joins a family by code and replaces the local data", async () => {
    const store = await freshStore();
    await store.joinFamily("k7m2-9qxp");
    const state = store.getAppState();
    expect(state.familyCode).toBe("K7M29QXP");
    expect(state.members.map((m) => m.name)).toEqual(["Bia"]);
    expect(state.example).toBe(false);
  });

  it("refuses a malformed code without calling the cloud", async () => {
    const store = await freshStore();
    await expect(store.joinFamily("abc")).rejects.toThrow("codigo_invalido");
    expect(cloud.fetchFamily).not.toHaveBeenCalled();
  });

  it("creates a family with a code and starts empty from the example", async () => {
    const store = await freshStore();
    const code = await store.createFamily();
    const state = store.getAppState();
    expect(code).toBe("K7M29QXP");
    expect(state.familyCode).toBe("K7M29QXP");
    expect(state.members).toEqual([]);
    expect(cloud.addMember).not.toHaveBeenCalled();
  });

  it("shows a new purchase at once and sends it with the family code", async () => {
    const store = await freshStore();
    await store.joinFamily("K7M29QXP");
    store.addPurchase({
      memberId: "6f1c0e0a-0000-4000-8000-000000000001",
      description: "Mercado",
      amountCents: 5990,
      installments: 1,
      date: "2026-12-10",
    });
    expect(store.getAppState().purchases).toHaveLength(1);
    expect(cloud.addPurchase).toHaveBeenCalledWith(
      "K7M29QXP",
      expect.objectContaining({ description: "Mercado", amountCents: 5990 }),
    );
  });

  it("keeps working on this device after leaving the family", async () => {
    const store = await freshStore();
    await store.joinFamily("K7M29QXP");
    store.leaveFamily();
    store.addMember("Leo");
    expect(store.getAppState().familyCode).toBeNull();
    expect(cloud.addMember).not.toHaveBeenCalled();
  });
});
