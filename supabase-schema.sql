-- FATU FACIL: banco de dados das famílias (Supabase / Lovable Cloud).
-- Como aplicar: cole tudo no SQL Editor do Supabase e execute uma vez.
-- (No Lovable, peça: "aplique o schema de docs/supabase-schema.sql".)
--
-- Segurança: as tabelas ficam fechadas (RLS ligado, sem políticas). O app só
-- chega aos dados pelas funções abaixo, e todas exigem o código da família.
-- Quem não tem o código não lê nem escreve nada.

create extension if not exists pgcrypto with schema extensions;

create table if not exists public.families (
  id uuid primary key default gen_random_uuid(),
  code text not null unique check (code ~ '^[A-HJ-NP-Z2-9]{8}$'),
  card_name text not null default 'Cartão da família' check (char_length(card_name) <= 40),
  limit_cents integer not null default 0 check (limit_cents >= 0),
  closing_day integer not null default 25 check (closing_day between 1 and 31),
  created_at timestamptz not null default now()
);

create table if not exists public.members (
  id uuid primary key,
  family_id uuid not null references public.families(id) on delete cascade,
  name text not null check (char_length(name) between 1 and 30),
  color integer not null check (color between 1 and 6),
  created_at timestamptz not null default now()
);

create table if not exists public.purchases (
  id uuid primary key,
  family_id uuid not null references public.families(id) on delete cascade,
  member_id uuid not null references public.members(id) on delete cascade,
  description text not null check (char_length(description) <= 60),
  amount_cents integer not null check (amount_cents > 0),
  installments integer not null default 1 check (installments between 1 and 12),
  purchased_on date not null,
  created_at timestamptz not null default now()
);

create index if not exists members_family_idx on public.members (family_id);
create index if not exists purchases_family_idx on public.purchases (family_id);

alter table public.families enable row level security;
alter table public.members enable row level security;
alter table public.purchases enable row level security;
revoke all on public.families, public.members, public.purchases from anon, authenticated;

-- Código -> id da família. Código errado espera meio segundo (atrapalha tentativa em massa).
create or replace function public._family_id(p_code text) returns uuid
language plpgsql stable security definer set search_path = public as $$
declare v_id uuid;
begin
  select id into v_id from public.families
   where code = upper(regexp_replace(coalesce(p_code, ''), '[^A-Za-z0-9]', '', 'g'));
  if v_id is null then
    perform pg_sleep(0.5);
    raise exception 'codigo_invalido';
  end if;
  return v_id;
end $$;

-- Cria a família e devolve o código único (8 letras/números sem 0, O, 1, I).
create or replace function public.create_family(p_card_name text, p_limit_cents integer, p_closing_day integer)
returns json language plpgsql security definer set search_path = public, extensions as $$
declare
  v_alphabet constant text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  v_code text; v_bytes bytea; i integer;
begin
  loop
    v_code := ''; v_bytes := gen_random_bytes(8);
    for i in 0..7 loop
      v_code := v_code || substr(v_alphabet, (get_byte(v_bytes, i) & 31) + 1, 1);
    end loop;
    begin
      insert into public.families (code, card_name, limit_cents, closing_day)
      values (v_code, left(coalesce(nullif(trim(p_card_name), ''), 'Cartão da família'), 40),
              greatest(coalesce(p_limit_cents, 0), 0), coalesce(p_closing_day, 25));
      exit;
    exception when unique_violation then null;
    end;
  end loop;
  return json_build_object('code', v_code);
end $$;

create or replace function public.get_family(p_code text) returns json
language plpgsql stable security definer set search_path = public as $$
declare v_family uuid := public._family_id(p_code);
begin
  return (select json_build_object(
    'card', json_build_object('name', f.card_name, 'limitCents', f.limit_cents, 'closingDay', f.closing_day),
    'members', coalesce((select json_agg(json_build_object('id', m.id, 'name', m.name, 'color', m.color) order by m.created_at)
                         from public.members m where m.family_id = f.id), '[]'::json),
    'purchases', coalesce((select json_agg(json_build_object(
                    'id', p.id, 'memberId', p.member_id, 'description', p.description,
                    'amountCents', p.amount_cents, 'installments', p.installments,
                    'date', to_char(p.purchased_on, 'YYYY-MM-DD')) order by p.created_at)
                         from public.purchases p where p.family_id = f.id), '[]'::json))
  from public.families f where f.id = v_family);
end $$;

create or replace function public.update_card(p_code text, p_name text, p_limit_cents integer, p_closing_day integer)
returns void language plpgsql security definer set search_path = public as $$
begin
  update public.families
     set card_name = left(coalesce(nullif(trim(p_name), ''), 'Cartão da família'), 40),
         limit_cents = p_limit_cents, closing_day = p_closing_day
   where id = public._family_id(p_code);
end $$;

create or replace function public.add_member(p_code text, p_id uuid, p_name text, p_color integer)
returns void language plpgsql security definer set search_path = public as $$
begin
  insert into public.members (id, family_id, name, color)
  values (p_id, public._family_id(p_code), left(trim(p_name), 30), p_color)
  on conflict (id) do nothing;
end $$;

create or replace function public.remove_member(p_code text, p_id uuid)
returns void language plpgsql security definer set search_path = public as $$
begin
  delete from public.members where id = p_id and family_id = public._family_id(p_code);
end $$;

create or replace function public.add_purchase(
  p_code text, p_id uuid, p_member_id uuid, p_description text,
  p_amount_cents integer, p_installments integer, p_date date)
returns void language plpgsql security definer set search_path = public as $$
declare v_family uuid := public._family_id(p_code);
begin
  if not exists (select 1 from public.members where id = p_member_id and family_id = v_family) then
    raise exception 'membro_invalido';
  end if;
  insert into public.purchases (id, family_id, member_id, description, amount_cents, installments, purchased_on)
  values (p_id, v_family, p_member_id, left(coalesce(nullif(trim(p_description), ''), 'Compra'), 60),
          p_amount_cents, p_installments, p_date)
  on conflict (id) do nothing;
end $$;

create or replace function public.remove_purchase(p_code text, p_id uuid)
returns void language plpgsql security definer set search_path = public as $$
begin
  delete from public.purchases where id = p_id and family_id = public._family_id(p_code);
end $$;

revoke all on function public._family_id(text) from public, anon, authenticated;
revoke all on function public.create_family(text, integer, integer) from public;
revoke all on function public.get_family(text) from public;
revoke all on function public.update_card(text, text, integer, integer) from public;
revoke all on function public.add_member(text, uuid, text, integer) from public;
revoke all on function public.remove_member(text, uuid) from public;
revoke all on function public.add_purchase(text, uuid, uuid, text, integer, integer, date) from public;
revoke all on function public.remove_purchase(text, uuid) from public;
grant execute on function
  public.create_family(text, integer, integer), public.get_family(text),
  public.update_card(text, text, integer, integer), public.add_member(text, uuid, text, integer),
  public.remove_member(text, uuid), public.add_purchase(text, uuid, uuid, text, integer, integer, date),
  public.remove_purchase(text, uuid)
to anon, authenticated;
