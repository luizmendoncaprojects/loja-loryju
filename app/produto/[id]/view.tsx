"use client";

import { Check } from "lucide-react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { BottomBar, Chip, Empty, Loading, Photo, PhotoBadge, Price, ShopBar } from "@/components/ui.tsx";
import { roomFor } from "@/lib/logic.ts";
import { addToCart, useDb } from "@/lib/store.ts";

export default function ProductView() {
  const { id } = useParams<{ id: string }>();
  const db = useDb();
  const [photo, setPhoto] = useState(0);
  const [size, setSize] = useState("");
  const [added, setAdded] = useState(false);
  const track = useRef<HTMLDivElement>(null);
  if (!db)
    return (
      <>
        <ShopBar back="/" title="" />
        <Loading />
      </>
    );
  const p = db.products.find((x) => x.id === id && x.active);
  if (!p)
    return (
      <>
        <ShopBar back="/" title="" />
        <Empty title="Peça indisponível">
          <Link href="/" className="text-sm font-medium text-primary">Ver outras peças</Link>
        </Empty>
      </>
    );

  const needsSize = p.sizes.length > 0;
  const chosen = needsSize ? size || undefined : undefined;
  const lineQty = db.cart.find((c) => c.productId === p.id && c.size === chosen)?.qty ?? 0;
  const canAdd = p.quantity > 0 && (!needsSize || !!size) && lineQty < roomFor(db, p.id, chosen);
  const inCart = db.cart.filter((c) => c.productId === p.id).reduce((s, c) => s + c.qty, 0);

  return (
    <>
      <ShopBar back="/" title="" />
      <main className="flex flex-1 flex-col">
        <div className="bg-secondary px-6 pb-5 pt-6">
          <div className="relative">
            <div
              ref={track}
              className="no-scrollbar flex snap-x snap-mandatory overflow-x-auto"
              onScroll={(e) => setPhoto(Math.round(e.currentTarget.scrollLeft / e.currentTarget.clientWidth))}
            >
              {(p.photos.length ? p.photos : [undefined]).map((src, i) => (
                <div key={i} className="w-full shrink-0 snap-center">
                  <Photo src={src} alt={`${p.name}, foto ${i + 1}`} className="arch-4-5 bg-background" />
                </div>
              ))}
            </div>
            <PhotoBadge p={p} />
          </div>
          {p.photos.length > 1 && (
            <div className="mt-4 flex justify-center gap-2">
              {p.photos.map((src, i) => (
                <button
                  key={i}
                  type="button"
                  aria-label={`Ver foto ${i + 1}`}
                  aria-pressed={i === photo}
                  onClick={() => {
                    const el = track.current;
                    el?.scrollTo({ left: i * el.clientWidth, behavior: "smooth" });
                  }}
                  className={`w-12 overflow-hidden rounded-lg border-2 ${i === photo ? "border-primary" : "border-transparent opacity-60"}`}
                >
                  <Photo src={src} alt="" className="aspect-[3/4]" />
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="space-y-6 px-5 py-6">
          <div className="space-y-2">
            <p className="text-sm text-leaf">{p.category}</p>
            <h1 className="font-display text-[28px] leading-tight">{p.name}</h1>
            <Price p={p} big />
          </div>

          {needsSize && (
            <section className="space-y-3">
              <div className="flex items-baseline justify-between">
                <h2 className="text-sm font-medium">Tamanho</h2>
                {!size && p.quantity > 0 && <span className="text-xs text-muted-foreground">Escolha um tamanho</span>}
              </div>
              <div className="flex flex-wrap gap-2">
                {p.sizes.map((s) => (
                  <Chip key={s} active={size === s} disabled={p.quantity === 0} onClick={() => { setSize(s); setAdded(false); }} className="min-w-12">
                    {s}
                  </Chip>
                ))}
              </div>
            </section>
          )}

          <p className="text-sm text-muted-foreground">
            {p.quantity === 0
              ? "Esgotado no momento."
              : p.quantity <= 2
                ? `Últimas ${p.quantity === 1 ? "unidade" : `${p.quantity} unidades`}!`
                : `${p.quantity} unidades disponíveis`}
          </p>

          {p.description && (
            <section className="space-y-2 border-t pt-5">
              <h2 className="text-sm font-medium">Sobre a peça</h2>
              <p className="whitespace-pre-line text-sm leading-relaxed text-muted-foreground">{p.description}</p>
            </section>
          )}
        </div>

        <BottomBar>
          {added ? (
            <Button asChild className="h-12 w-full rounded-full text-base">
              <Link href="/carrinho">
                <Check /> Adicionado · Ver sacola ({inCart})
              </Link>
            </Button>
          ) : (
            <Button
              className="h-12 w-full rounded-full text-base"
              disabled={!canAdd}
              onClick={async () => {
                await addToCart(p.id, chosen);
                setAdded(true);
              }}
            >
              {p.quantity === 0
                ? "Esgotado"
                : needsSize && !size
                  ? "Escolha um tamanho"
                  : canAdd
                    ? "Adicionar à sacola"
                    : "Máximo disponível na sacola"}
            </Button>
          )}
        </BottomBar>
      </main>
    </>
  );
}
