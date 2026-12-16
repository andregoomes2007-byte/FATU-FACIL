import { createFileRoute } from "@tanstack/react-router";
import { useState, type FormEvent } from "react";
import { Trash2 } from "lucide-react";
import { toast } from "sonner";
import { AppShell, LoadingBlock, MemberDot } from "@/components/AppShell";
import { FamilySync } from "@/components/FamilySync";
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
import { parseBRL, type Member } from "@/lib/finance";
import { addMember, removeMember, updateCard, useAppState, type AppState } from "@/lib/store";

export const Route = createFileRoute("/familia")({
  head: () => ({
    meta: [
      { title: "Família e cartão — FATU FACIL" },
      {
        name: "description",
        content: "Cadastre quem usa o cartão da família e defina o limite e o dia de fechamento.",
      },
      { property: "og:title", content: "Família e cartão — FATU FACIL" },
      {
        property: "og:description",
        content: "Cadastre quem usa o cartão da família e defina o limite e o dia de fechamento.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: FamiliaPage,
});

function FamiliaPage() {
  const state = useAppState();
  return (
    <AppShell>
      {state ? <Familia key={state.familyCode ?? "local"} state={state} /> : <LoadingBlock />}
    </AppShell>
  );
}

function Familia({ state }: { state: AppState }) {
  const { card, members, purchases } = state;
  const [cardName, setCardName] = useState(card.name);
  const [limit, setLimit] = useState(
    card.limitCents > 0 ? (card.limitCents / 100).toFixed(2).replace(".", ",") : "",
  );
  const [closingDay, setClosingDay] = useState(String(card.closingDay));
  const [cardError, setCardError] = useState("");
  const [name, setName] = useState("");
  const [nameError, setNameError] = useState("");
  const [removing, setRemoving] = useState<Member | null>(null);

  function saveCard(event: FormEvent) {
    event.preventDefault();
    const limitCents = parseBRL(limit);
    const day = Number(closingDay);
    if (limitCents === null) return setCardError("Digite um limite válido, como 5.000,00.");
    if (!Number.isInteger(day) || day < 1 || day > 31)
      return setCardError("O dia de fechamento vai de 1 a 31.");
    updateCard({ name: cardName.trim() || "Cartão da família", limitCents, closingDay: day });
    setCardError("");
    toast.success("Cartão atualizado");
  }

  function saveMember(event: FormEvent) {
    event.preventDefault();
    const clean = name.trim();
    if (!clean) return setNameError("Digite um nome.");
    if (members.some((m) => m.name.toLowerCase() === clean.toLowerCase()))
      return setNameError("Já existe alguém com esse nome.");
    addMember(clean);
    setName("");
    setNameError("");
  }

  const removingCount = removing ? purchases.filter((p) => p.memberId === removing.id).length : 0;

  return (
    <>
      <FamilySync state={state} />
      <section aria-labelledby="cartao" className="rounded-3xl border bg-card p-5">
        <h1 id="cartao" className="font-display text-xl font-bold">
          Cartão
        </h1>
        <form onSubmit={saveCard} className="mt-4 flex flex-col gap-4">
          <div className="flex flex-col gap-2">
            <Label htmlFor="nome-cartao">Nome do cartão</Label>
            <Input
              id="nome-cartao"
              maxLength={40}
              value={cardName}
              onChange={(e) => setCardName(e.target.value)}
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="flex min-w-0 flex-col gap-2">
              <Label htmlFor="limite">Limite (R$)</Label>
              <Input
                id="limite"
                inputMode="decimal"
                placeholder="5.000,00"
                value={limit}
                onChange={(e) => setLimit(e.target.value)}
              />
            </div>
            <div className="flex min-w-0 flex-col gap-2">
              <Label htmlFor="fechamento">Dia de fechamento</Label>
              <Input
                id="fechamento"
                inputMode="numeric"
                value={closingDay}
                onChange={(e) => setClosingDay(e.target.value)}
              />
            </div>
          </div>
          <p className="text-xs text-muted-foreground">
            Compras feitas depois do dia de fechamento entram na fatura do mês seguinte.
          </p>
          {cardError && (
            <p role="alert" className="text-sm font-medium text-destructive">
              {cardError}
            </p>
          )}
          <Button type="submit">Salvar cartão</Button>
        </form>
      </section>

      <section aria-labelledby="membros" className="rounded-3xl border bg-card p-5">
        <h2 id="membros" className="font-display text-xl font-bold">
          Família
        </h2>
        <p className="text-sm text-muted-foreground">Quem usa o cartão.</p>

        <form onSubmit={saveMember} className="mt-4 grid grid-cols-[minmax(0,1fr)_auto] gap-2">
          <Input
            aria-label="Nome do membro"
            placeholder="Nome"
            maxLength={30}
            value={name}
            onChange={(e) => setName(e.target.value)}
          />
          <Button type="submit">Adicionar</Button>
        </form>
        {nameError && (
          <p role="alert" className="mt-2 text-sm font-medium text-destructive">
            {nameError}
          </p>
        )}

        {members.length === 0 ? (
          <p className="mt-4 rounded-2xl border border-dashed p-5 text-center text-sm text-muted-foreground">
            Ninguém cadastrado ainda.
          </p>
        ) : (
          <ul className="mt-4 flex flex-col divide-y">
            {members.map((member) => (
              <li
                key={member.id}
                className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 py-2.5"
              >
                <div className="flex min-w-0 items-center gap-2">
                  <MemberDot color={member.color} />
                  <span className="truncate font-medium">{member.name}</span>
                </div>
                <button
                  type="button"
                  aria-label={`Remover ${member.name}`}
                  onClick={() => setRemoving(member)}
                  className="rounded-md p-2 text-muted-foreground hover:bg-secondary hover:text-destructive"
                >
                  <Trash2 className="size-4" />
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>

      <AlertDialog open={removing !== null} onOpenChange={(o) => !o && setRemoving(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Remover {removing?.name}?</AlertDialogTitle>
            <AlertDialogDescription>
              {removingCount > 0
                ? `As ${removingCount} compras lançadas no nome dessa pessoa também serão apagadas.`
                : "Essa pessoa não tem compras lançadas."}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => {
                if (removing) removeMember(removing.id);
                setRemoving(null);
              }}
            >
              Remover
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
