import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";
import { ChevronLeft, ChevronRight, Plus, Trash2, X } from "lucide-react";
import { toast } from "sonner";
import { AppShell, LoadingBlock, MemberDot } from "@/components/AppShell";
import { PurchaseDialog } from "@/components/PurchaseDialog";
import { Button } from "@/components/ui/button";
import {
  addMonths,
  dayLabel,
  formatBRL,
  invoiceItems,
  invoiceKeyFor,
  monthLabel,
  toISODate,
  totalsByMember,
  usedLimitCents,
} from "@/lib/finance";
import {
  keepExample,
  removePurchase,
  restorePurchase,
  startFromScratch,
  useAppState,
  type AppState,
} from "@/lib/store";

export const Route = createFileRoute("/")({
  validateSearch: (search: Record<string, unknown>): { mes?: string } => {
    const mes = search["mes"];
    return typeof mes === "string" && /^\d{4}-(0[1-9]|1[0-2])$/.test(mes) ? { mes } : {};
  },
  head: () => ({
    meta: [
      { title: "FATU FACIL — a fatura do cartão da família" },
      {
        name: "description",
        content:
          "Veja a fatura do cartão que a família divide: cada compra com o nome de quem fez e quanto cada um deve no mês.",
      },
      { property: "og:title", content: "FATU FACIL — a fatura do cartão da família" },
      {
        property: "og:description",
        content: "Cada compra com o nome de quem fez e quanto cada um deve no fim do mês.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: FaturaPage,
});

function FaturaPage() {
  const state = useAppState();
  const { mes } = Route.useSearch();
  return <AppShell>{state ? <Fatura state={state} mes={mes} /> : <LoadingBlock />}</AppShell>;
}

function Fatura({ state, mes }: { state: AppState; mes: string | undefined }) {
  const [open, setOpen] = useState(false);
  const { card, members, purchases } = state;

  const currentKey = invoiceKeyFor(toISODate(new Date()), card.closingDay);
  const key = mes ?? currentKey;
  const items = invoiceItems(purchases, card.closingDay, key);
  const total = items.reduce((sum, item) => sum + item.amountCents, 0);
  const byMember = totalsByMember(items);
  const used = usedLimitCents(purchases, card.closingDay, currentKey);
  const available = card.limitCents - used;
  const percent = card.limitCents > 0 ? Math.min(100, (used / card.limitCents) * 100) : 0;
  const status = key === currentKey ? "Aberta" : key < currentKey ? "Fechada" : "Futura";
  const memberOf = new Map(members.map((m) => [m.id, m]));

  return (
    <>
      {state.example && (
        <div className="flex items-start gap-3 rounded-2xl border border-dashed bg-card p-4 text-sm">
          <div className="min-w-0 flex-1">
            <p className="font-medium">Estes são dados de exemplo.</p>
            <p className="text-muted-foreground">Apague tudo para cadastrar a sua família.</p>
            <Button size="sm" className="mt-3" onClick={startFromScratch}>
              Começar do zero
            </Button>
          </div>
          <button
            type="button"
            aria-label="Manter os exemplos"
            onClick={keepExample}
            className="rounded-md p-1 text-muted-foreground hover:bg-secondary"
          >
            <X className="size-4" />
          </button>
        </div>
      )}

      <section
        aria-label="Cartão"
        className="bg-card-gradient shadow-card rounded-3xl p-5 text-ink-foreground"
      >
        <div className="flex items-center justify-between gap-3">
          <p className="min-w-0 truncate text-sm font-medium opacity-80">{card.name}</p>
          <span className="shrink-0 rounded-full bg-accent px-2.5 py-0.5 text-xs font-semibold text-accent-foreground">
            {status}
          </span>
        </div>
        <p className="mt-6 text-sm opacity-80">Fatura de {monthLabel(key)}</p>
        <p data-testid="invoice-total" className="font-display text-4xl font-extrabold tabular-nums">
          {formatBRL(total)}
        </p>

        <div className="mt-6">
          <div
            role="progressbar"
            aria-label="Limite usado"
            aria-valuenow={Math.round(percent)}
            aria-valuemin={0}
            aria-valuemax={100}
            className="h-2 overflow-hidden rounded-full bg-ink-foreground/20"
          >
            <div
              className={`h-full rounded-full ${available < 0 ? "bg-destructive" : "bg-accent"}`}
              style={{ width: `${percent}%` }}
            />
          </div>
          <div className="mt-2 flex justify-between gap-3 text-xs">
            <span className="opacity-80">
              Usado <span data-testid="limit-used">{formatBRL(used)}</span> de{" "}
              {formatBRL(card.limitCents)}
            </span>
            <span data-testid="limit-available" className="font-semibold">
              {card.limitCents === 0
                ? "Limite não definido"
                : available >= 0
                  ? `Disponível ${formatBRL(available)}`
                  : `Estourou ${formatBRL(-available)}`}
            </span>
          </div>
          <p className="mt-3 text-xs opacity-70">Fecha todo dia {card.closingDay}</p>
        </div>
      </section>

      <div className="flex items-center justify-between">
        <Button asChild variant="outline" size="icon" aria-label="Fatura anterior">
          <Link to="/" search={{ mes: addMonths(key, -1) }}>
            <ChevronLeft />
          </Link>
        </Button>
        <div className="text-center">
          <p className="font-display text-lg font-bold first-letter:uppercase">{monthLabel(key)}</p>
          {key !== currentKey && (
            <Link to="/" className="text-xs font-medium text-primary underline underline-offset-2">
              Voltar para a fatura atual
            </Link>
          )}
        </div>
        <Button asChild variant="outline" size="icon" aria-label="Próxima fatura">
          <Link to="/" search={{ mes: addMonths(key, 1) }}>
            <ChevronRight />
          </Link>
        </Button>
      </div>

      {members.length === 0 ? (
        <div className="rounded-2xl border bg-card p-6 text-center">
          <p className="font-display text-lg font-bold">Cadastre a família primeiro</p>
          <p className="mt-1 text-sm text-muted-foreground">
            Adicione quem usa o cartão e defina o limite para começar a lançar compras.
          </p>
          <Button asChild className="mt-4">
            <Link to="/familia">Cadastrar família e limite</Link>
          </Button>
        </div>
      ) : (
        <>
          <section aria-labelledby="quem" className="flex flex-col gap-3">
            <h2 id="quem" className="font-display text-lg font-bold">
              Quem deve quanto
            </h2>
            <ul className="flex flex-col gap-2">
              {members.map((member) => {
                const value = byMember[member.id] ?? 0;
                const share = total > 0 ? (value / total) * 100 : 0;
                return (
                  <li key={member.id} className="rounded-2xl border bg-card p-3">
                    <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3">
                      <div className="flex min-w-0 items-center gap-2">
                        <MemberDot color={member.color} />
                        <span className="truncate font-medium">{member.name}</span>
                      </div>
                      <span className="font-semibold tabular-nums">{formatBRL(value)}</span>
                    </div>
                    <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-muted">
                      <div
                        className="h-full rounded-full"
                        style={{
                          width: `${share}%`,
                          backgroundColor: `var(--member-${member.color})`,
                        }}
                      />
                    </div>
                  </li>
                );
              })}
            </ul>
          </section>

          <section aria-labelledby="compras" className="flex flex-col gap-3">
            <h2 id="compras" className="font-display text-lg font-bold">
              Compras desta fatura
            </h2>
            {items.length === 0 ? (
              <p className="rounded-2xl border border-dashed p-6 text-center text-sm text-muted-foreground">
                Nenhuma compra nesta fatura ainda.
              </p>
            ) : (
              <ul className="flex flex-col divide-y rounded-2xl border bg-card">
                {items.map((item) => {
                  const member = memberOf.get(item.purchase.memberId);
                  return (
                    <li
                      key={item.purchase.id}
                      className="grid grid-cols-[minmax(0,1fr)_auto_auto] items-center gap-2 p-3"
                    >
                      <div className="min-w-0">
                        <p className="truncate font-medium">{item.purchase.description}</p>
                        <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
                          <MemberDot color={member?.color ?? 1} className="size-2" />
                          <span className="truncate">
                            {member?.name ?? "Sem nome"} · {dayLabel(item.purchase.date)}
                            {item.of > 1 && ` · parcela ${item.number}/${item.of}`}
                          </span>
                        </p>
                      </div>
                      <span className="font-semibold tabular-nums">
                        {formatBRL(item.amountCents)}
                      </span>
                      <button
                        type="button"
                        aria-label={`Remover ${item.purchase.description}`}
                        className="rounded-md p-2 text-muted-foreground hover:bg-secondary hover:text-destructive"
                        onClick={() => {
                          const removed = item.purchase;
                          removePurchase(removed.id);
                          toast("Compra removida", {
                            action: { label: "Desfazer", onClick: () => restorePurchase(removed) },
                          });
                        }}
                      >
                        <Trash2 className="size-4" />
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>

          <div className="pointer-events-none fixed inset-x-0 bottom-20 z-30">
            <div className="mx-auto flex max-w-xl justify-end px-4">
              <Button
                size="lg"
                onClick={() => setOpen(true)}
                className="pointer-events-auto h-12 rounded-full px-5 text-base shadow-card"
              >
                <Plus /> Adicionar compra
              </Button>
            </div>
          </div>
          <PurchaseDialog open={open} onOpenChange={setOpen} members={members} />
        </>
      )}
    </>
  );
}
