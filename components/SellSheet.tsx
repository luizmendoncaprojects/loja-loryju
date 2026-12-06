"use client";

import { Check, Minus, Plus, Undo2 } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { Chip } from "@/components/ui.tsx";
import { brl, effectivePrice, type Product, type Sale } from "@/lib/logic.ts";
import { cancelSale, registerSale } from "@/lib/store.ts";

const when = (t: number) => new Date(t).toLocaleString("pt-BR", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" });

/** Marcar a peça como vendida (baixa o estoque) e desfazer vendas dela. */
export function SellSheet({ product, sales }: { product: Product; sales: Sale[] }) {
  const [size, setSize] = useState("");
  const [qty, setQty] = useState(1);
  const [error, setError] = useState("");
  const [done, setDone] = useState("");
  const [busy, setBusy] = useState(false);

  const needsSize = product.sizes.length > 0;
  const count = Math.max(1, Math.min(qty, product.quantity));
  const price = effectivePrice(product);

  async function run(fn: () => Promise<void>, message: string) {
    setError("");
    setDone("");
    setBusy(true);
    try {
      await fn();
      setDone(message);
    } catch (e) {
      setError((e as Error).message);
    }
    setBusy(false);
  }

  return (
    <Sheet onOpenChange={() => { setSize(""); setQty(1); setError(""); setDone(""); }}>
      <SheetTrigger asChild>
        <Button type="button" variant="outline" className="h-12 flex-1 rounded-full border-primary text-base text-primary">
          <Check /> Vendido
        </Button>
      </SheetTrigger>
      <SheetContent side="bottom" className="mx-auto max-h-[85dvh] max-w-md overflow-y-auto rounded-t-3xl">
        <SheetHeader className="pb-0">
          <SheetTitle className="font-display text-2xl font-normal">Marcar como vendido</SheetTitle>
          <SheetDescription>
            {product.name}: {product.quantity} em estoque, {brl(price)} cada.
          </SheetDescription>
        </SheetHeader>
        <div className="space-y-4 px-4 pb-6">
          {product.quantity === 0 ? (
            <p className="text-sm text-muted-foreground">Peça sem estoque.</p>
          ) : (
            <>
              {needsSize && (
                <div className="flex flex-wrap gap-2" role="group" aria-label="Tamanho vendido">
                  {product.sizes.map((s) => (
                    <Chip key={s} active={size === s} onClick={() => setSize(s)} className="h-11 min-w-12">{s}</Chip>
                  ))}
                </div>
              )}
              <div className="flex items-center justify-between">
                <div className="flex items-center rounded-full border">
                  <button type="button" aria-label="Diminuir quantidade" disabled={count <= 1} onClick={() => setQty(count - 1)} className="grid size-11 place-items-center disabled:opacity-30">
                    <Minus className="size-4" />
                  </button>
                  <span className="w-8 text-center tabular-nums">{count}</span>
                  <button type="button" aria-label="Aumentar quantidade" disabled={count >= product.quantity} onClick={() => setQty(count + 1)} className="grid size-11 place-items-center disabled:opacity-30">
                    <Plus className="size-4" />
                  </button>
                </div>
                <p className="text-xl font-semibold">{brl(price * count)}</p>
              </div>
              <Button
                type="button"
                className="h-12 w-full rounded-full text-base"
                disabled={busy || (needsSize && !size)}
                onClick={() =>
                  run(async () => {
                    await registerSale(product.id, count, needsSize ? size : undefined);
                    setSize("");
                    setQty(1);
                  }, "Venda registrada. Estoque atualizado.")
                }
              >
                {needsSize && !size ? "Escolha o tamanho" : "Confirmar venda"}
              </Button>
            </>
          )}
          {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
          {done && <p role="status" className="text-sm font-medium text-primary">{done}</p>}

          {sales.length > 0 && (
            <section className="space-y-1 border-t pt-4">
              <h3 className="text-sm font-semibold">Vendas desta peça</h3>
              <ul className="divide-y">
                {sales.slice(0, 10).map((s) => (
                  <li key={s.id} className="flex items-center gap-3 py-2">
                    <p className="min-w-0 flex-1 text-sm">
                      {s.qty}x{s.size && ` ${s.size}`}, {brl(s.unitPriceCents * s.qty)}
                      <span className="block text-xs text-muted-foreground">{when(s.soldAt)}</span>
                    </p>
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      className="h-11 rounded-full"
                      disabled={busy}
                      onClick={() => {
                        if (confirm("Desfazer esta venda? A peça volta ao estoque.")) void run(() => cancelSale(s.id), "Venda desfeita.");
                      }}
                    >
                      <Undo2 /> Desfazer
                    </Button>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </div>
      </SheetContent>
    </Sheet>
  );
}
