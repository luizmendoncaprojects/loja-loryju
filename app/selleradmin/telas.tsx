"use client";

import { ChevronRight, ExternalLink, LogOut } from "lucide-react";
import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Photo, Price } from "@/components/ui.tsx";
import { brl, type Db, type Sale } from "@/lib/logic.ts";
import { signOut } from "@/lib/store.ts";
import { cn } from "@/lib/utils";
import { SellerPage } from "./shell.tsx";

const BASE = "/selleradmin";
const when = (t: number) => new Date(t).toLocaleString("pt-BR", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" });

export function SaleList({ sales }: { sales: Sale[] }) {
  if (sales.length === 0) return <p className="px-8 py-10 text-center text-sm text-muted-foreground">Nenhuma venda ainda.</p>;
  return (
    <ul className="divide-y px-4">
      {sales.map((s) => (
        <li key={s.id} className="flex items-center gap-3 py-3">
          <p className="min-w-0 flex-1 text-sm">
            <Link href={`${BASE}/produto/${s.productId}`} className="line-clamp-1 font-medium">{s.name}</Link>
            <span className="block text-xs text-muted-foreground">
              {s.qty}x{s.size && ` ${s.size}`} · {when(s.soldAt)}
            </span>
          </p>
          <p className="font-semibold">{brl(s.unitPriceCents * s.qty)}</p>
        </li>
      ))}
    </ul>
  );
}

const bySale = (db: Db) => [...db.sales].sort((a, b) => b.soldAt - a.soldAt);

export function Pecas() {
  return (
    <SellerPage>
      {(db) => {
        const products = [...db.products].sort((a, b) => b.createdAt - a.createdAt);
        return products.length === 0 ? (
          <p className="px-8 py-12 text-center text-sm text-muted-foreground">Nenhuma peça ainda. Toque no botão + para cadastrar a primeira.</p>
        ) : (
          <ul className="divide-y px-4">
            {products.map((p) => (
              <li key={p.id}>
                <Link href={`${BASE}/produto/${p.id}`} className="flex items-center gap-3 py-3">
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
        );
      }}
    </SellerPage>
  );
}

export function Vendas() {
  return <SellerPage>{(db) => <SaleList sales={bySale(db)} />}</SellerPage>;
}

export function Conta() {
  return (
    <SellerPage>
      {(_, seller) => (
        <div className="space-y-4 px-4 pt-6">
          <div className="rounded-2xl bg-secondary px-4 py-3">
            <p className="text-sm">Você está logada como</p>
            <p className="font-display text-3xl text-primary">{seller.name}</p>
          </div>
          <Button asChild variant="outline" className="h-12 w-full rounded-full text-base">
            <Link href="/" target="_blank"><ExternalLink /> Ver a loja</Link>
          </Button>
          <Button variant="outline" className="h-12 w-full rounded-full border-destructive text-base text-destructive" onClick={signOut}>
            <LogOut /> Sair
          </Button>
        </div>
      )}
    </SellerPage>
  );
}
