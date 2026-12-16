import { Link } from "@tanstack/react-router";
import { History, ReceiptText, Users } from "lucide-react";
import type { ReactNode } from "react";
import { useAppState } from "@/lib/store";

const tab =
  "flex flex-1 flex-col items-center gap-1 rounded-xl py-2 text-xs font-medium text-muted-foreground transition-colors";
const activeTab = "bg-secondary text-foreground";

export function AppShell({ children }: { children: ReactNode }) {
  const state = useAppState();
  return (
    <div className="mx-auto flex min-h-screen w-full max-w-xl flex-col px-4 pb-40">
      <header className="flex items-center justify-between py-5">
        <span className="font-display text-xl font-extrabold tracking-tight">
          FATU <span className="rounded-md bg-accent px-1.5 text-accent-foreground">FACIL</span>
        </span>
        <span className="text-xs text-muted-foreground">Um cartão, a família toda</span>
      </header>
      {state?.syncError && (
        <p
          role="alert"
          className="mb-4 rounded-2xl border border-destructive/40 bg-card p-3 text-sm font-medium text-destructive"
        >
          Não consegui sincronizar com a família. Confira a internet; o app tenta de novo sozinho.
        </p>
      )}
      <main className="flex flex-1 flex-col gap-6">{children}</main>
      <nav
        aria-label="Principal"
        className="fixed inset-x-0 bottom-0 z-40 border-t bg-background/95 backdrop-blur-sm"
      >
        <div className="mx-auto flex max-w-xl gap-2 px-4 py-2">
          <Link
            to="/"
            className={tab}
            activeOptions={{ exact: true, includeSearch: false }}
            activeProps={{ className: activeTab }}
          >
            <ReceiptText className="size-5" aria-hidden />
            Fatura
          </Link>
          <Link to="/historico" className={tab} activeProps={{ className: activeTab }}>
            <History className="size-5" aria-hidden />
            Histórico
          </Link>
          <Link to="/familia" className={tab} activeProps={{ className: activeTab }}>
            <Users className="size-5" aria-hidden />
            Família
          </Link>
        </div>
      </nav>
    </div>
  );
}

export function MemberDot({ color, className = "" }: { color: number; className?: string }) {
  return (
    <span
      aria-hidden
      className={`inline-block size-3 shrink-0 rounded-full ${className}`}
      style={{ backgroundColor: `var(--member-${color})` }}
    />
  );
}

export function LoadingBlock() {
  return <div className="h-52 animate-pulse rounded-3xl bg-muted" aria-label="Carregando" />;
}
