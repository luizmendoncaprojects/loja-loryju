"use client";

import { ChevronRight, Plus } from "lucide-react";
import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Logo, Photo, Price, TopBar } from "@/components/ui.tsx";
import { brl, monthStats } from "@/lib/logic.ts";
import { cn } from "@/lib/utils";
import { signOut } from "@/lib/store.ts";
import { SellerGate } from "./gate.tsx";

export default function SellerHome() {
  return (
    <SellerGate>
      {(db, seller) => {
        const base = "/selleradmin";
        const products = [...db.products].sort((a, b) => b.createdAt - a.createdAt);
        const stats = monthStats(db);
        return (
          <>
            <TopBar
              title={
                <div className="flex items-baseline gap-2">
                  <Logo small />
                  <span className="truncate text-sm opacity-80">Painel · {seller.name}</span>
                </div>
              }
              right={
                <Button variant="ghost" size="sm" className="rounded-full hover:bg-white/15 hover:text-white" onClick={signOut}>
                  Sair
                </Button>
              }
            />
            <main className="flex-1 pb-24">
              <section aria-label="Resumo do mês" className="grid grid-cols-2 gap-3 px-4 pt-4">
                <div className="col-span-2 rounded-2xl bg-primary px-4 py-3 text-primary-foreground">
                  <p className="text-sm">Total vendido este mês</p>
                  <p className="font-display text-3xl">{brl(stats.totalCents)}</p>
                </div>
                {[
                  { value: stats.sold, label: stats.sold === 1 ? "peça vendida este mês" : "peças vendidas este mês" },
                  { value: stats.added, label: stats.added === 1 ? "peça cadastrada este mês" : "peças cadastradas este mês" },
                ].map((s) => (
                  <div key={s.label} className="rounded-2xl bg-secondary px-4 py-3">
                    <p className="font-display text-3xl text-primary">{s.value}</p>
                    <p className="text-sm leading-snug">{s.label}</p>
                  </div>
                ))}
              </section>
              {products.length === 0 && (
                <p className="px-8 py-12 text-center text-sm text-muted-foreground">
                  Nenhuma peça ainda. Toque em “Nova peça” para cadastrar a primeira.
                </p>
              )}
              <ul className="divide-y px-4">
                {products.map((p) => (
                  <li key={p.id}>
                    <Link href={`${base}/produto/${p.id}`} className="flex items-center gap-3 py-3">
                      <Photo src={p.photos[0]} alt={p.name} className={cn("w-15 shrink-0 arch-3-4", !p.active && "opacity-50")} />
                      <div className="min-w-0 flex-1 space-y-1">
                        <p className="line-clamp-1 font-medium">{p.name}</p>
                        <Price p={p} />
                        <div className="flex flex-wrap gap-1">
                          <Badge variant={p.quantity === 0 ? "destructive" : "secondary"}>
                            {p.quantity === 0 ? "Esgotado" : `${p.quantity} em estoque`}
                          </Badge>
                          {!p.active && <Badge variant="outline">Oculta</Badge>}
                        </div>
                      </div>
                      <ChevronRight className="size-4 text-muted-foreground" />
                    </Link>
                  </li>
                ))}
              </ul>
              <div className="fixed inset-x-0 bottom-0 mx-auto max-w-md p-4 pb-[max(1rem,env(safe-area-inset-bottom))]">
                <Button asChild className="h-12 w-full rounded-full text-base shadow-lg">
                  <Link href={`${base}/produto/novo`}>
                    <Plus /> Nova peça
                  </Link>
                </Button>
              </div>
            </main>
          </>
        );
      }}
    </SellerGate>
  );
}
