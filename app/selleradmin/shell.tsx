"use client";

import { Home, Plus, Receipt, Shirt, UserRound, type LucideIcon } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { Logo, TopBar } from "@/components/ui.tsx";
import type { Db, Seller } from "@/lib/logic.ts";
import { cn } from "@/lib/utils";
import { SellerGate } from "./gate.tsx";

const BASE = "/selleradmin";

const TABS: { href: string; label: string; icon: LucideIcon }[] = [
  { href: BASE, label: "Início", icon: Home },
  { href: `${BASE}/pecas`, label: "Peças", icon: Shirt },
  { href: `${BASE}/vendas`, label: "Vendas", icon: Receipt },
  { href: `${BASE}/conta`, label: "Conta", icon: UserRound },
];

function Tab({ href, label, icon: Icon, active }: (typeof TABS)[number] & { active: boolean }) {
  return (
    <Link href={href} aria-current={active ? "page" : undefined} className="flex flex-1 flex-col items-center gap-0.5 py-2 text-xs font-medium">
      <span className={cn("grid h-8 w-14 place-items-center rounded-full transition-colors", active ? "bg-secondary text-primary" : "text-muted-foreground")}>
        <Icon className="size-5" aria-hidden />
      </span>
      <span className={active ? "text-primary" : "text-muted-foreground"}>{label}</span>
    </Link>
  );
}

/** Barra inferior do painel: duas abas, o botão central de nova peça e mais duas abas. */
function BottomNav() {
  const path = usePathname();
  const [left, right] = [TABS.slice(0, 2), TABS.slice(2)];
  const active = (href: string) => (href === BASE ? path === BASE : path.startsWith(href));
  return (
    <nav
      aria-label="Painel"
      className="fixed inset-x-0 bottom-0 z-20 mx-auto flex max-w-md items-end rounded-t-3xl border-t bg-background px-2 pb-[max(0.25rem,env(safe-area-inset-bottom))] shadow-[0_-4px_16px_rgb(8_61_34/0.08)]"
    >
      {left.map((t) => <Tab key={t.href} {...t} active={active(t.href)} />)}
      <div className="flex flex-1 justify-center">
        <Link
          href={`${BASE}/produto/novo`}
          aria-label="Nova peça"
          className="-mt-6 grid size-16 place-items-center rounded-full bg-primary text-primary-foreground shadow-lg ring-4 ring-background transition-transform active:scale-95"
        >
          <Plus className="size-8" aria-hidden />
        </Link>
      </div>
      {right.map((t) => <Tab key={t.href} {...t} active={active(t.href)} />)}
    </nav>
  );
}

/** Moldura das telas do painel: login, cabeçalho verde e barra inferior. */
export function SellerPage({ children }: { children: (db: Db, seller: Seller) => ReactNode }) {
  return (
    <SellerGate>
      {(db, seller) => (
        <>
          <TopBar
            title={
              <div className="flex items-baseline gap-2">
                <Logo small />
                <span className="truncate text-sm opacity-80">Painel · {seller.name}</span>
              </div>
            }
          />
          <main className="flex-1 pb-28">{children(db, seller)}</main>
          <BottomNav />
        </>
      )}
    </SellerGate>
  );
}
