import { useState, type FormEvent } from "react";
import { toast } from "sonner";
import { MemberDot } from "@/components/AppShell";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  MAX_INSTALLMENTS,
  formatBRL,
  installmentAmounts,
  parseBRL,
  toISODate,
  type Member,
} from "@/lib/finance";
import { addPurchase } from "@/lib/store";

type Props = { open: boolean; onOpenChange: (open: boolean) => void; members: Member[] };

export function PurchaseDialog({ open, onOpenChange, members }: Props) {
  const [memberId, setMemberId] = useState("");
  const [amount, setAmount] = useState("");
  const [description, setDescription] = useState("");
  const [date, setDate] = useState(() => toISODate(new Date()));
  const [installments, setInstallments] = useState(1);
  const [error, setError] = useState("");

  const cents = parseBRL(amount);

  function submit(event: FormEvent) {
    event.preventDefault();
    if (!memberId) return setError("Escolha quem fez a compra.");
    if (cents === null) return setError("Digite um valor válido, como 59,90.");
    if (!date) return setError("Informe a data da compra.");
    addPurchase({
      memberId,
      amountCents: cents,
      description: description.trim() || "Compra",
      date,
      installments,
    });
    toast.success("Compra adicionada à fatura");
    setAmount("");
    setDescription("");
    setInstallments(1);
    setError("");
    onOpenChange(false);
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="font-display text-xl">Nova compra</DialogTitle>
          <DialogDescription>Ela entra na fatura no nome de quem comprou.</DialogDescription>
        </DialogHeader>
        <form onSubmit={submit} className="flex flex-col gap-4">
          <fieldset className="flex flex-col gap-2">
            <legend className="mb-2 text-sm font-medium">Quem comprou?</legend>
            <div className="grid grid-cols-2 gap-2">
              {members.map((member) => (
                <button
                  key={member.id}
                  type="button"
                  aria-pressed={memberId === member.id}
                  onClick={() => setMemberId(member.id)}
                  className={`flex min-w-0 items-center gap-2 rounded-xl border px-3 py-2.5 text-left text-sm font-medium transition-colors ${
                    memberId === member.id
                      ? "border-primary bg-primary text-primary-foreground"
                      : "bg-card hover:bg-secondary"
                  }`}
                >
                  <MemberDot color={member.color} />
                  <span className="truncate">{member.name}</span>
                </button>
              ))}
            </div>
          </fieldset>

          <div className="flex flex-col gap-2">
            <Label htmlFor="valor">Valor (R$)</Label>
            <Input
              id="valor"
              inputMode="decimal"
              placeholder="0,00"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              className="h-12 text-lg font-semibold"
            />
          </div>

          <div className="flex flex-col gap-2">
            <Label htmlFor="descricao">O que foi? (opcional)</Label>
            <Input
              id="descricao"
              placeholder="Ex.: supermercado"
              maxLength={60}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="flex min-w-0 flex-col gap-2">
              <Label htmlFor="data">Data</Label>
              <Input id="data" type="date" value={date} onChange={(e) => setDate(e.target.value)} />
            </div>
            <div className="flex min-w-0 flex-col gap-2">
              <Label htmlFor="parcelas">Parcelas</Label>
              <select
                id="parcelas"
                value={installments}
                onChange={(e) => setInstallments(Number(e.target.value))}
                className="h-9 rounded-md border border-input bg-transparent px-3 text-sm"
              >
                {Array.from({ length: MAX_INSTALLMENTS }, (_, i) => i + 1).map((n) => (
                  <option key={n} value={n}>
                    {n === 1 ? "À vista" : `${n}x`}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {cents !== null && installments > 1 && (
            <p className="text-sm text-muted-foreground">
              {installments}x de {formatBRL(installmentAmounts(cents, installments)[1] ?? 0)}, uma em
              cada fatura.
            </p>
          )}
          {error && (
            <p role="alert" className="text-sm font-medium text-destructive">
              {error}
            </p>
          )}
          <Button type="submit" size="lg" className="h-12 text-base">
            Adicionar compra
          </Button>
        </form>
      </DialogContent>
    </Dialog>
  );
}
