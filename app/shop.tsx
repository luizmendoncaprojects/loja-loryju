"use client";

import { Search, SlidersHorizontal, X } from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Sheet, SheetClose, SheetContent, SheetDescription, SheetFooter, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { Awning, Chip, Empty, Loading, Photo, PhotoBadge, Price, ShopBar } from "@/components/ui.tsx";
import { CATEGORIES, filterProducts, NO_FILTERS, SIZES, type Filters, type Sort } from "@/lib/logic.ts";
import { useDb } from "@/lib/store.ts";

const SORTS: { value: Sort; label: string }[] = [
  { value: "novidades", label: "Novidades" },
  { value: "menor-preco", label: "Menor preço" },
  { value: "maior-preco", label: "Maior preço" },
];

/** Filtros ficam na URL: voltar da peça mantém a busca, e o link pode ser compartilhado. */
function useFilters(): [Filters, (patch: Partial<Filters>) => void] {
  const sp = useSearchParams();
  const router = useRouter();
  const path = usePathname();
  const sort = sp.get("ordem") as Sort | null;
  const f: Filters = {
    q: sp.get("q") ?? "",
    category: sp.get("cat") ?? "",
    size: sp.get("tam") ?? "",
    promo: sp.get("promo") === "1",
    sort: SORTS.some((s) => s.value === sort) ? sort! : "novidades",
  };
  const set = (patch: Partial<Filters>) => {
    const n = { ...f, ...patch };
    const u = new URLSearchParams();
    if (n.q) u.set("q", n.q);
    if (n.category) u.set("cat", n.category);
    if (n.size) u.set("tam", n.size);
    if (n.promo) u.set("promo", "1");
    if (n.sort !== "novidades") u.set("ordem", n.sort);
    const qs = u.toString();
    router.replace(qs ? `${path}?${qs}` : path, { scroll: false });
  };
  return [f, set];
}

export default function Shop() {
  const db = useDb();
  const [f, setF] = useFilters();
  const [q, setQ] = useState(f.q);
  if (!db)
    return (
      <>
        <ShopBar />
        <Loading />
      </>
    );

  const active = db.products.filter((p) => p.active);
  const cats = CATEGORIES.filter((c) => active.some((p) => p.category === c));
  const sizes = SIZES.filter((s) => active.some((p) => p.sizes.includes(s)));
  const products = filterProducts(db.products, f);
  const extra = Number(!!f.size) + Number(f.promo) + Number(f.sort !== "novidades");
  const anyFilter = extra > 0 || !!f.category || !!f.q;

  const cover = active.find((p) => p.quantity > 0 && p.photos[0]);
  return (
    <>
      <ShopBar />
      <Awning />
      {!anyFilter && (
        <section className="flex items-center gap-4 px-5 pb-5 pt-4">
          <h1 className="min-w-0 flex-1 font-display text-[34px] leading-[1.15] text-primary">Vista o seu jeito</h1>
          {cover && (
            <Link href={`/produto/${cover.id}`} className="w-28 shrink-0 rotate-3">
              <Photo src={cover.photos[0]} alt={cover.name} className="arch-3-4 outline-4 outline-secondary" />
            </Link>
          )}
        </section>
      )}
      <div className="sticky top-14 z-10 space-y-3 border-b bg-background/95 pb-3 pt-3 backdrop-blur">
        <div className="flex gap-2 px-4">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              type="search"
              value={q}
              onChange={(e) => {
                setQ(e.target.value);
                setF({ q: e.target.value });
              }}
              placeholder="Buscar peças"
              aria-label="Buscar peças"
              className="h-11 rounded-full border-input pl-10 shadow-none"
            />
          </div>
          <Sheet>
            <SheetTrigger asChild>
              <Button variant="outline" className="relative h-11 rounded-full border-input px-4 shadow-none" aria-label="Filtros">
                <SlidersHorizontal />
                Filtros
                {extra > 0 && (
                  <span className="grid size-5 place-items-center rounded-full bg-primary text-[11px] text-primary-foreground">
                    {extra}
                  </span>
                )}
              </Button>
            </SheetTrigger>
            <SheetContent side="bottom" className="mx-auto max-w-md rounded-t-3xl">
              <SheetHeader className="pb-0">
                <SheetTitle className="font-display text-2xl font-normal">Filtros</SheetTitle>
                <SheetDescription>Refine as peças da loja.</SheetDescription>
              </SheetHeader>
              <div className="space-y-6 px-4">
                <section className="space-y-3">
                  <h3 className="text-sm font-medium">Tamanho</h3>
                  <div className="flex flex-wrap gap-2">
                    {sizes.map((s) => (
                      <Chip key={s} active={f.size === s} onClick={() => setF({ size: f.size === s ? "" : s })} className="min-w-12">
                        {s}
                      </Chip>
                    ))}
                  </div>
                </section>
                <section className="space-y-3">
                  <h3 className="text-sm font-medium">Ordenar por</h3>
                  <div className="flex flex-wrap gap-2">
                    {SORTS.map((s) => (
                      <Chip key={s.value} active={f.sort === s.value} onClick={() => setF({ sort: s.value })}>
                        {s.label}
                      </Chip>
                    ))}
                  </div>
                </section>
                <section className="space-y-3">
                  <h3 className="text-sm font-medium">Preço</h3>
                  <Chip active={f.promo} onClick={() => setF({ promo: !f.promo })}>
                    Só promoções
                  </Chip>
                </section>
              </div>
              <SheetFooter className="flex-row gap-2">
                <Button
                  variant="ghost"
                  className="h-12 flex-1 rounded-full"
                  onClick={() => setF({ size: "", promo: false, sort: "novidades" })}
                >
                  Limpar
                </Button>
                <SheetClose asChild>
                  <Button className="h-12 flex-[2] rounded-full">
                    Ver {products.length} {products.length === 1 ? "peça" : "peças"}
                  </Button>
                </SheetClose>
              </SheetFooter>
            </SheetContent>
          </Sheet>
        </div>
        <div className="no-scrollbar flex gap-2 overflow-x-auto px-4">
          <Chip active={!f.category} onClick={() => setF({ category: "" })}>
            Tudo
          </Chip>
          {cats.map((c) => (
            <Chip key={c} active={f.category === c} onClick={() => setF({ category: f.category === c ? "" : c })}>
              {c}
            </Chip>
          ))}
        </div>
      </div>

      <div className="flex items-center justify-between px-4 pb-3 pt-4 text-sm text-muted-foreground">
        <span>
          {products.length} {products.length === 1 ? "peça" : "peças"}
        </span>
        {anyFilter && (
          <button
            className="inline-flex items-center gap-1 font-medium text-primary"
            onClick={() => {
              setQ("");
              setF(NO_FILTERS);
            }}
          >
            <X className="size-3.5" /> Limpar filtros
          </button>
        )}
      </div>

      {products.length === 0 ? (
        <Empty title={active.length ? "Nada com esse filtro" : "Arrumando a vitrine"}>
          <p className="text-sm text-muted-foreground">
            {active.length ? "Tente outra busca ou limpe os filtros." : "As peças novas aparecem aqui em breve."}
          </p>
        </Empty>
      ) : (
        <main className="grid grid-cols-2 gap-x-3 gap-y-7 px-4 pb-12">
          {products.map((p) => (
            <Link key={p.id} href={`/produto/${p.id}`} className="group space-y-2">
              <div className="relative">
                <Photo
                  src={p.photos[0]}
                  alt={p.name}
                  className={`arch-3-4 bg-secondary transition-transform group-active:scale-[0.98] ${p.quantity === 0 ? "opacity-55 grayscale" : ""}`}
                />
                <PhotoBadge p={p} />
              </div>
              <div className="space-y-0.5 px-0.5">
                <p className="line-clamp-1 text-sm">{p.name}</p>
                <Price p={p} />
              </div>
            </Link>
          ))}
        </main>
      )}
    </>
  );
}
