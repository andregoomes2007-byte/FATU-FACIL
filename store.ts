// The only module that reads or writes saved data. Data lives in this browser and,
// once the family has an access code, is also kept in the cloud (see cloud.ts).
// Screens use useAppState() and the actions below, never localStorage or Supabase directly.
import { useSyncExternalStore } from "react";
import * as cloud from "./cloud";
import {
  MEMBER_COLORS,
  isValidCode,
  normalizeCode,
  toISODate,
  type CardSettings,
  type Member,
  type Purchase,
} from "./finance";

export type AppState = {
  card: CardSettings;
  members: Member[];
  purchases: Purchase[];
  /** true while the app still shows the example family */
  example: boolean;
  /** access code of the synced family; null while the data stays on this device */
  familyCode: string | null;
  /** true when the last cloud call failed */
  syncError: boolean;
};

const STORAGE_KEY = "fatura-em-familia:v1";
const POLL_MS = 15000;
const listeners = new Set<() => void>();
let state: AppState | null = null;
/** counts local changes, so a slow cloud read never overwrites a newer local edit */
let mutations = 0;

function daysAgo(days: number): string {
  const date = new Date();
  date.setDate(date.getDate() - days);
  return toISODate(date);
}

function exampleState(): AppState {
  const members: Member[] = [
    { id: "m1", name: "Ana", color: 1 },
    { id: "m2", name: "Carlos", color: 2 },
    { id: "m3", name: "Júlia", color: 3 },
    { id: "m4", name: "Pedro", color: 4 },
  ];
  const p = (
    id: string,
    memberId: string,
    description: string,
    amountCents: number,
    days: number,
    installments = 1,
  ): Purchase => ({ id, memberId, description, amountCents, installments, date: daysAgo(days) });
  return {
    card: { name: "Cartão da família", limitCents: 800000, closingDay: 25 },
    members,
    purchases: [
      p("p1", "m1", "Supermercado", 48790, 1),
      p("p2", "m2", "Posto de gasolina", 22000, 2),
      p("p3", "m3", "Tênis", 35990, 4, 3),
      p("p4", "m4", "Jogo online", 14990, 5),
      p("p5", "m1", "Farmácia", 8635, 7),
      p("p6", "m2", "Geladeira", 329900, 40, 10),
      p("p7", "m3", "Lanche", 4250, 9),
    ],
    example: true,
    familyCode: null,
    syncError: false,
  };
}

function load(): AppState {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const saved = JSON.parse(raw) as Partial<AppState>;
      return {
        ...exampleState(),
        ...saved,
        familyCode: saved.familyCode ?? null,
        syncError: false,
      };
    }
  } catch {
    // unreadable storage: fall back to the example
  }
  return exampleState();
}

function current(): AppState {
  if (state === null) state = load();
  return state;
}

function commit(next: AppState) {
  state = next;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // storage full or blocked: keep working in memory
  }
  listeners.forEach((listener) => listener());
}

function update(change: (prev: AppState) => AppState) {
  mutations += 1;
  commit(change(current()));
}

/** Current data outside React (tests, event handlers). */
export function getAppState(): AppState {
  return current();
}

// ---- cloud sync ----

let refreshing = false;
let queued: boolean | null = null;

/** Reads the family from the cloud. `markError` keeps the error banner after a failed write. */
export async function refresh(markError = false): Promise<void> {
  const code = current().familyCode;
  if (!code || !cloud.cloudEnabled) return;
  if (refreshing) {
    queued = queued === true || markError;
    return;
  }
  refreshing = true;
  const started = mutations;
  try {
    const data = await cloud.fetchFamily(code);
    if (started === mutations) {
      commit({ ...current(), ...data, example: false, syncError: markError });
    }
  } catch {
    commit({ ...current(), syncError: true });
  } finally {
    refreshing = false;
    if (queued !== null) {
      const again = queued;
      queued = null;
      void refresh(again);
    }
  }
}

function push(call: (code: string) => Promise<unknown>) {
  const code = current().familyCode;
  if (!code || !cloud.cloudEnabled) return;
  call(code).then(
    () => refresh(false),
    () => refresh(true),
  );
}

let timer: ReturnType<typeof setInterval> | null = null;
const onFocus = () => void refresh();

function startPolling() {
  if (timer !== null) return;
  timer = setInterval(() => {
    if (document.visibilityState === "visible") void refresh();
  }, POLL_MS);
  window.addEventListener("focus", onFocus);
  void refresh();
}

function stopPolling() {
  if (timer !== null) clearInterval(timer);
  timer = null;
  window.removeEventListener("focus", onFocus);
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  if (listeners.size === 1) startPolling();
  return () => {
    listeners.delete(listener);
    if (listeners.size === 0) stopPolling();
  };
}

/** null until the browser has loaded the saved data. */
export function useAppState(): AppState | null {
  return useSyncExternalStore(subscribe, current, () => null);
}

// ---- family code ----

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const asUuid = (id: string) => (UUID.test(id) ? id : crypto.randomUUID());

/** Creates the family in the cloud and returns its access code. Local data moves along. */
export async function createFamily(): Promise<string> {
  const prev = current();
  const card = prev.example ? { ...prev.card, limitCents: 0 } : prev.card;
  const code = await cloud.createFamily(card);
  // the example family uses short ids; the database needs real UUIDs
  const ids = new Map((prev.example ? [] : prev.members).map((m) => [m.id, asUuid(m.id)]));
  const members = [...ids].map(([oldId, id]) => {
    const member = prev.members.find((m) => m.id === oldId);
    return { ...(member as Member), id };
  });
  const purchases = (prev.example ? [] : prev.purchases)
    .filter((p) => ids.has(p.memberId))
    .map((p) => ({ ...p, id: asUuid(p.id), memberId: ids.get(p.memberId) ?? p.memberId }));
  await Promise.all(members.map((member) => cloud.addMember(code, member)));
  await Promise.all(purchases.map((purchase) => cloud.addPurchase(code, purchase)));
  update((s) => ({
    ...s,
    card,
    members,
    purchases,
    example: false,
    familyCode: code,
    syncError: false,
  }));
  return code;
}

/** Joins an existing family; the data on this device is replaced by the family's. */
export async function joinFamily(text: string): Promise<void> {
  if (!isValidCode(text)) throw new Error("codigo_invalido");
  const code = normalizeCode(text);
  const data = await cloud.fetchFamily(code);
  update((s) => ({ ...s, ...data, example: false, familyCode: code, syncError: false }));
}

/** Stops syncing; the family's data stays on this device as a local copy. */
export function leaveFamily() {
  update((prev) => ({ ...prev, familyCode: null, syncError: false }));
}

// ---- data ----

function nextColor(members: Member[]): number {
  const used = new Set(members.map((m) => m.color));
  let color = 1;
  while (used.has(color) && color < MEMBER_COLORS) color += 1;
  return used.has(color) ? (members.length % MEMBER_COLORS) + 1 : color;
}

export function updateCard(card: CardSettings) {
  update((prev) => ({ ...prev, card }));
  push((code) => cloud.updateCard(code, card));
}

export function addMember(name: string) {
  const member: Member = {
    id: crypto.randomUUID(),
    name,
    color: nextColor(current().members),
  };
  update((prev) => ({ ...prev, members: [...prev.members, member] }));
  push((code) => cloud.addMember(code, member));
}

export function removeMember(id: string) {
  update((prev) => ({
    ...prev,
    members: prev.members.filter((m) => m.id !== id),
    purchases: prev.purchases.filter((p) => p.memberId !== id),
  }));
  push((code) => cloud.removeMember(code, id));
}

export function addPurchase(data: Omit<Purchase, "id">) {
  const purchase: Purchase = { ...data, id: crypto.randomUUID() };
  update((prev) => ({ ...prev, purchases: [...prev.purchases, purchase] }));
  push((code) => cloud.addPurchase(code, purchase));
}

export function restorePurchase(purchase: Purchase) {
  update((prev) => ({ ...prev, purchases: [...prev.purchases, purchase] }));
  push((code) => cloud.addPurchase(code, purchase));
}

export function removePurchase(id: string) {
  update((prev) => ({ ...prev, purchases: prev.purchases.filter((p) => p.id !== id) }));
  push((code) => cloud.removePurchase(code, id));
}

export function keepExample() {
  update((prev) => ({ ...prev, example: false }));
}

export function startFromScratch() {
  update((prev) => ({
    card: { ...prev.card, limitCents: 0 },
    members: [],
    purchases: [],
    example: false,
    familyCode: null,
    syncError: false,
  }));
}
