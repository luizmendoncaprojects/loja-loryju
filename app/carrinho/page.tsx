"use client";

import { Minus, Plus, Trash2 } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { BottomBar, Empty, Loading, Photo, ShopBar } from "@/components/ui.tsx";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { brl, cleanCart, effectivePrice, roomFor, whatsappOrderLink } from "@/lib/logic.ts";
import { rememberName, setCartQty, useDb } from "@/lib/store.ts";

export default function Cart() {
  const db = useDb();
  const [error, setError] = useState("");
  // null = ainda não editado: usa o nome salvo no aparelho
  const [nameInput, setName] = useState<string | null>(null);
  if (!db)
    return (
      <>
        <ShopBar back="/" title="Sacola" />
        <Loading />
      </>
    );
  const lines = cleanCart(db).map((c) => ({ ...c, p: db.products.find((p) => p.id === c.productId)! }));
  const total = lines.reduce((s, l) => s + effectivePrice(l.p) * l.qty, 0);
  const count = lines.reduce((s, l) => s + l.qty, 0);

  const name = nameInput ?? db.customerName ?? "";

  function request(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    try {
      const link = whatsappOrderLink(
        process.env.NEXT_PUBLIC_WHATSAPP ?? "",
        name,
        lines.map((l) => ({ name: l.p.name, size: l.size, qty: l.qty, unitPriceCents: effectivePrice(l.p) })),
      );
      rememberName(name);
      // a sacola continua cheia: a cliente pode desistir antes de enviar
      if (!window.open(link, "_blank")) window.location.assign(link);
    } catch (e) {
      setError((e as Error).message);
    }
  }

  return (
    <>
      <ShopBar back="/" title="Sacola" />
      {lines.length === 0 ? (
        <Empty title="Sua sacola está vazia">
          <p className="text-sm text-muted-foreground">Escolha suas peças e peça direto para a loja.</p>
          <Button asChild className="mt-2 rounded-full">
            <Link href="/">Ver peças</Link>
          </Button>
        </Empty>
      ) : (
        <>
          <ul className="flex-1 divide-y px-4">
            {lines.map(({ p, qty, size }) => (
              <li key={p.id + (size ?? "")} className="flex gap-3 py-4">
                <Link href={`/produto/${p.id}`} className="shrink-0">
                  <Photo src={p.photos[0]} alt={p.name} className="w-21 arch-3-4" />
                </Link>
                <div className="flex min-w-0 flex-1 flex-col">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <Link href={`/produto/${p.id}`} className="line-clamp-1 font-medium">{p.name}</Link>
                      {size && <p className="text-sm text-muted-foreground">Tamanho {size}</p>}
                    </div>
                    <button aria-label={`Remover ${p.name}`} onClick={() => setCartQty(p.id, 0, size)} className="p-1 text-muted-foreground hover:text-destructive">
                      <Trash2 className="size-4" />
                    </button>
                  </div>
                  <div className="mt-auto flex items-end justify-between">
                    <div className="flex items-center rounded-full border bg-background">
                      <button aria-label="Diminuir" onClick={() => setCartQty(p.id, qty - 1, size)} className="grid size-9 place-items-center">
                        <Minus className="size-3.5" />
                      </button>
                      <span className="w-6 text-center text-sm tabular-nums">{qty}</span>
                      <button
                        aria-label="Aumentar"
                        disabled={qty >= roomFor(db, p.id, size)}
                        onClick={() => setCartQty(p.id, qty + 1, size)}
                        className="grid size-9 place-items-center disabled:opacity-30"
                      >
                        <Plus className="size-3.5" />
                      </button>
                    </div>
                    <span className="font-semibold">{brl(effectivePrice(p) * qty)}</span>
                  </div>
                </div>
              </li>
            ))}
          </ul>
          <form id="request-form" onSubmit={request} className="space-y-4 border-t bg-muted/60 px-4 py-5">
            <div>
              <h2 className="font-display text-xl">Seus dados</h2>
              <p className="text-sm text-muted-foreground">Vai junto na mensagem do pedido.</p>
            </div>
            <div className="space-y-2">
              <Label htmlFor="name">Nome</Label>
              <Input
                id="name"
                autoComplete="name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Como podemos te chamar?"
                className="h-11 rounded-xl bg-background"
                required
              />
            </div>
          </form>
          <BottomBar>
            <div className="flex items-baseline justify-between">
              <span className="text-muted-foreground">
                Total · {count} {count === 1 ? "item" : "itens"}
              </span>
              <span className="text-xl font-semibold">{brl(total)}</span>
            </div>
            {error && <p className="text-sm text-destructive">{error}</p>}
            <Button type="submit" form="request-form" className="h-12 w-full rounded-full text-base">
              Pedir pelo WhatsApp
            </Button>
            <p className="text-center text-xs text-muted-foreground">Abre o WhatsApp com a mensagem pronta. É só enviar.</p>
          </BottomBar>
        </>
      )}
    </>
  );
}
