"use client";

import Link from "next/link";
import { brl, monthStats } from "@/lib/logic.ts";
import { SellerPage } from "./shell.tsx";
import { SaleList } from "./telas.tsx";

/** Início do painel: números do mês e as últimas vendas. */
export default function SellerHome() {
  return (
    <SellerPage>
      {(db) => {
        const stats = monthStats(db);
        const recent = [...db.sales].sort((a, b) => b.soldAt - a.soldAt).slice(0, 5);
        return (
          <>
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
            <div className="flex items-baseline justify-between px-4 pb-1 pt-6">
              <h2 className="font-display text-xl">Últimas vendas</h2>
              <Link href="/selleradmin/vendas" className="text-sm font-medium text-primary">Ver todas</Link>
            </div>
            <SaleList sales={recent} />
          </>
        );
      }}
    </SellerPage>
  );
}
