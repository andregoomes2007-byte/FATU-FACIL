// Calls to the family database. Every call carries the family code; the database
// functions in docs/supabase-schema.sql refuse anything without a valid one.
import type { CardSettings, Member, Purchase } from "./finance";
import { supabase } from "./supabase";

export type CloudFamily = { card: CardSettings; members: Member[]; purchases: Purchase[] };

export const cloudEnabled = supabase !== null;

async function rpc<T>(name: string, args: Record<string, unknown>): Promise<T> {
  if (!supabase) throw new Error("cloud_off");
  const { data, error } = await supabase.rpc(name, args);
  if (error) throw new Error(error.message);
  return data as T;
}

export function isInvalidCode(error: unknown): boolean {
  return error instanceof Error && error.message.includes("codigo_invalido");
}

export async function createFamily(card: CardSettings): Promise<string> {
  const result = await rpc<{ code: string }>("create_family", {
    p_card_name: card.name,
    p_limit_cents: card.limitCents,
    p_closing_day: card.closingDay,
  });
  return result.code;
}

export function fetchFamily(code: string): Promise<CloudFamily> {
  return rpc<CloudFamily>("get_family", { p_code: code });
}

export function updateCard(code: string, card: CardSettings) {
  return rpc("update_card", {
    p_code: code,
    p_name: card.name,
    p_limit_cents: card.limitCents,
    p_closing_day: card.closingDay,
  });
}

export function addMember(code: string, member: Member) {
  return rpc("add_member", {
    p_code: code,
    p_id: member.id,
    p_name: member.name,
    p_color: member.color,
  });
}

export function removeMember(code: string, id: string) {
  return rpc("remove_member", { p_code: code, p_id: id });
}

export function addPurchase(code: string, purchase: Purchase) {
  return rpc("add_purchase", {
    p_code: code,
    p_id: purchase.id,
    p_member_id: purchase.memberId,
    p_description: purchase.description,
    p_amount_cents: purchase.amountCents,
    p_installments: purchase.installments,
    p_date: purchase.date,
  });
}

export function removePurchase(code: string, id: string) {
  return rpc("remove_purchase", { p_code: code, p_id: id });
}
