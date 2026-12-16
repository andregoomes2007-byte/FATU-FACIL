import { useState } from "react";
import { toast } from "sonner";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { cloudEnabled, isInvalidCode } from "@/lib/cloud";
import { formatCode, isValidCode } from "@/lib/finance";
import { createFamily, joinFamily, leaveFamily, type AppState } from "@/lib/store";

export function FamilySync({ state }: { state: AppState }) {
  const [busy, setBusy] = useState(false);
  const [codeInput, setCodeInput] = useState("");
  const [error, setError] = useState("");
  const [confirmJoin, setConfirmJoin] = useState(false);
  const hasLocalData = !state.example && (state.members.length > 0 || state.purchases.length > 0);

  async function create() {
    setBusy(true);
    setError("");
    try {
      await createFamily();
      toast.success("Família criada. Compartilhe o código com quem usa o cartão.");
    } catch {
      setError("Não consegui criar a família. Confira a internet e tente de novo.");
    } finally {
      setBusy(false);
    }
  }

  async function join() {
    setBusy(true);
    setError("");
    try {
      await joinFamily(codeInput);
      setCodeInput("");
      toast.success("Você entrou na família.");
    } catch (e) {
      setError(
        isInvalidCode(e)
          ? "Não encontrei nenhuma família com esse código."
          : "Não consegui entrar. Confira a internet e tente de novo.",
      );
    } finally {
      setBusy(false);
    }
  }

  function askJoin() {
    if (!isValidCode(codeInput))
      return setError("Digite o código de 8 letras e números, como K7M2-9QXP.");
    setError("");
    if (hasLocalData) setConfirmJoin(true);
    else void join();
  }

  if (!cloudEnabled) {
    return (
      <section aria-labelledby="sync" className="rounded-3xl border border-dashed bg-card p-5">
        <h2 id="sync" className="font-display text-xl font-bold">
          Sincronizar com a família
        </h2>
        <p className="mt-1 text-sm text-muted-foreground">
          A sincronização ainda não está ligada neste ambiente. Os dados ficam só neste aparelho.
        </p>
      </section>
    );
  }

  if (state.familyCode) {
    const text = `Entre na nossa família no FATU FACIL com o código ${formatCode(state.familyCode)}: ${window.location.origin}`;
    return (
      <section
        aria-labelledby="sync"
        className="rounded-3xl bg-card-gradient p-5 text-ink-foreground"
      >
        <h2 id="sync" className="text-sm font-medium opacity-80">
          Código da família
        </h2>
        <p
          data-testid="family-code"
          className="font-display mt-1 text-3xl font-extrabold tracking-widest tabular-nums"
        >
          {formatCode(state.familyCode)}
        </p>
        <p className="mt-2 text-xs opacity-80">
          Quem digitar este código vê e lança compras na mesma fatura. Só passe para quem é da
          família.
        </p>
        <div className="mt-4 flex flex-wrap gap-2">
          <Button
            variant="secondary"
            onClick={async () => {
              try {
                await navigator.clipboard.writeText(formatCode(state.familyCode ?? ""));
                toast.success("Código copiado");
              } catch {
                toast.error("Não consegui copiar. Anote o código acima.");
              }
            }}
          >
            Copiar código
          </Button>
          <Button asChild variant="secondary">
            <a
              href={`https://wa.me/?text=${encodeURIComponent(text)}`}
              target="_blank"
              rel="noreferrer"
            >
              Enviar no WhatsApp
            </a>
          </Button>
          <Button
            variant="ghost"
            className="text-ink-foreground"
            onClick={() => {
              leaveFamily();
              toast("Você saiu da família. Os dados ficam neste aparelho.");
            }}
          >
            Sair desta família
          </Button>
        </div>
      </section>
    );
  }

  return (
    <section aria-labelledby="sync" className="rounded-3xl border bg-card p-5">
      <h2 id="sync" className="font-display text-xl font-bold">
        Sincronizar com a família
      </h2>
      <p className="mt-1 text-sm text-muted-foreground">
        Crie uma família para gerar um código, ou entre em uma que já existe.
      </p>
      <Button className="mt-4 w-full" disabled={busy} onClick={create}>
        Criar família e gerar código
      </Button>
      <div className="mt-5 flex flex-col gap-2">
        <Label htmlFor="codigo">Já tem um código?</Label>
        <div className="grid grid-cols-[minmax(0,1fr)_auto] gap-2">
          <Input
            id="codigo"
            autoCapitalize="characters"
            autoComplete="off"
            placeholder="K7M2-9QXP"
            maxLength={9}
            value={codeInput}
            onChange={(e) => setCodeInput(e.target.value)}
            className="tracking-widest uppercase"
          />
          <Button variant="outline" disabled={busy} onClick={askJoin}>
            Entrar
          </Button>
        </div>
      </div>
      {error && (
        <p role="alert" className="mt-3 text-sm font-medium text-destructive">
          {error}
        </p>
      )}
      <AlertDialog open={confirmJoin} onOpenChange={setConfirmJoin}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Entrar nessa família?</AlertDialogTitle>
            <AlertDialogDescription>
              Os membros e compras que estão só neste aparelho serão trocados pelos da família.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction onClick={() => void join()}>Entrar e trocar</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </section>
  );
}
