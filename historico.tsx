import { createFileRoute, Link } from "@tanstack/react-router";
import { ChevronRight } from "lucide-react";
import { AppShell, LoadingBlock, MemberDot } from "@/components/AppShell";
import {
  formatBRL,
  invoiceHistory,
  invoiceKeyFor,
  monthLabel,
  toISODate,
  type InvoiceSummary,
} from "@/lib/finance";
import { useAppState, type AppState } from "@/lib/store";

export const Route = createFileRoute("/historico")({
  head: () => ({
    meta: [
      { title: "Histórico — FATU FACIL" },
      {
        name: "description",
        content: "Todas as faturas do cartão da família, mês a mês, com quanto cada pessoa gastou.",
      },
    ],
  }),
  component: HistoricoPage,
});

function HistoricoPage() {
  const state = useAppState();
  return <AppShell>{state ? <Historico state={state} /> : <LoadingBlock />}</AppShell>;
}

function Historico({ state }: { state: AppState }) {
  const { card, members, purchases } = state;
  const currentKey = invoiceKeyFor(toISODate(new Date()), card.closingDay);
  const all = invoiceHistory(purchases, card.closingDay);
  const past = all.filter((s) => s.key <= currentKey);
  const upcoming = all.filter((s) => s.key > currentKey).sort((a, b) => a.key.localeCompare(b.key));
  const closed = past.filter((s) => s.key < currentKey);
  const average =
    closed.length > 0
      ? Math.round(closed.reduce((sum, s) => sum + s.totalCents, 0) / closed.length)
      : 0;

  if (all.length === 0) {
    return (
      <p className="rounded-2xl border border-dashed p-6 text-center text-sm text-muted-foreground">
        Quando você lançar compras, cada mês aparece aqui.
      </p>
    );
  }

  return (
    <>
      {closed.length > 0 && (
        <section
          aria-label="Resumo"
          className="rounded-3xl bg-card-gradient p-5 text-ink-foreground"
        >
          <p className="text-sm opacity-80">Média das {closed.length} faturas fechadas</p>
          <p
            data-testid="history-average"
            className="font-display text-4xl font-extrabold tabular-nums"
          >
            {formatBRL(average)}
          </p>
        </section>
      )}
      <InvoiceList
        title="Faturas anteriores e atual"
        rows={past}
        currentKey={currentKey}
        state={state}
      />
      {upcoming.length > 0 && (
        <InvoiceList
          title="Próximas faturas (parcelas)"
          rows={upcoming}
          currentKey={currentKey}
          state={state}
        />
      )}
    </>
  );
}

function InvoiceList({
  title,
  rows,
  currentKey,
  state,
}: {
  title: string;
  rows: InvoiceSummary[];
  currentKey: string;
  state: AppState;
}) {
  if (rows.length === 0) return null;
  return (
    <section aria-label={title} className="flex flex-col gap-3">
      <h2 className="font-display text-lg font-bold">{title}</h2>
      <ul className="flex flex-col gap-2">
        {rows.map((row) => (
          <li key={row.key}>
            <Link
              to="/"
              search={{ mes: row.key }}
              className="block rounded-2xl border bg-card p-4 transition-colors hover:bg-secondary"
            >
              <div className="grid grid-cols-[minmax(0,1fr)_auto_auto] items-center gap-2">
                <span className="font-display truncate font-bold first-letter:uppercase">
                  {monthLabel(row.key)}
                </span>
                <span className="font-semibold tabular-nums">{formatBRL(row.totalCents)}</span>
                <ChevronRight className="size-4 text-muted-foreground" aria-hidden />
              </div>
              <p className="mt-0.5 text-xs text-muted-foreground">
                {row.key === currentKey ? "Aberta" : row.key < currentKey ? "Fechada" : "Futura"}
              </p>
              <MemberBar row={row} members={state.members} />
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

function MemberBar({ row, members }: { row: InvoiceSummary; members: AppState["members"] }) {
  const parts = members.filter((m) => (row.byMember[m.id] ?? 0) > 0);
  return (
    <>
      <div className="mt-3 flex h-1.5 overflow-hidden rounded-full bg-muted" aria-hidden>
        {parts.map((m) => (
          <div
            key={m.id}
            style={{
              width: `${((row.byMember[m.id] ?? 0) / row.totalCents) * 100}%`,
              backgroundColor: `var(--member-${m.color})`,
            }}
          />
        ))}
      </div>
      <ul className="mt-2 flex flex-wrap gap-x-3 gap-y-1 text-xs text-muted-foreground">
        {parts.map((m) => (
          <li key={m.id} className="flex items-center gap-1">
            <MemberDot color={m.color} className="size-2" />
            {m.name} {formatBRL(row.byMember[m.id] ?? 0)}
          </li>
        ))}
      </ul>
    </>
  );
}
