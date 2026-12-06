"use client";

import { ChevronLeft, ShoppingBag } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import { brl, discountPct, effectivePrice, isPromo, type Product } from "@/lib/logic.ts";
import { useDb, useLoadError } from "@/lib/store.ts";
import { cn } from "@/lib/utils";

export function Loading() {
  const error = useLoadError();
  if (error)
    return (
      <p role="alert" className="px-8 py-16 text-center text-sm text-destructive">
        {error}
      </p>
    );
  return (
    <div className="grid grid-cols-2 gap-x-3 gap-y-6 p-4" aria-label="Carregando">
      {Array.from({ length: 4 }, (_, i) => (
        <div key={i} className="space-y-2">
          <div className="arch-3-4 animate-pulse bg-secondary" />
          <div className="h-3 w-3/4 animate-pulse rounded bg-muted" />
          <div className="h-3 w-1/3 animate-pulse rounded bg-muted" />
        </div>
      ))}
    </div>
  );
}

export function Empty({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <div className="flex flex-1 flex-col items-center justify-center gap-3 px-8 py-16 text-center">
      <p className="font-display text-xl">{title}</p>
      {children}
    </div>
  );
}

/** Nome da loja como letreiro pintado. Herda a cor de onde estiver. */
export function Logo({ small, className }: { small?: boolean; className?: string }) {
  return <span className={cn("font-display leading-none", small ? "text-xl" : "text-[28px]", className)}>Loryju</span>;
}

/** Toldo da fachada. Decorativo. */
export function Awning() {
  return (
    <div aria-hidden className="drop-shadow-[0_3px_0_rgb(8_61_34/0.18)]">
      <div className="awning" />
    </div>
  );
}

const iconBtn = "relative grid size-11 place-items-center rounded-full transition-colors hover:bg-white/15";

/** Cabeçalho branco fixo. `back` mostra a seta de voltar. */
export function TopBar({ title, back, right }: { title: ReactNode; back?: string; right?: ReactNode }) {
  return (
    <header className="sticky top-0 z-20 flex h-14 items-center gap-1 bg-primary px-2 text-primary-foreground">
      {back ? (
        <Link href={back} aria-label="Voltar" className={iconBtn}>
          <ChevronLeft className="size-5" />
        </Link>
      ) : (
        <span className="w-2" />
      )}
      <div className="min-w-0 flex-1 truncate font-medium">{title}</div>
      {right}
    </header>
  );
}

/** Cabeçalho da loja (cliente): logo e sacola. */
export function ShopBar({ back, title }: { back?: string; title?: ReactNode }) {
  const db = useDb();
  const count = db?.cart.reduce((s, c) => s + c.qty, 0) ?? 0;
  return (
    <TopBar
      back={back}
      title={
        title ?? (
          <Link href="/">
            <Logo />
          </Link>
        )
      }
      right={
        <Link href="/carrinho" aria-label={`Sacola, ${count} ${count === 1 ? "item" : "itens"}`} className={iconBtn}>
          <ShoppingBag className="size-5" />
          {count > 0 && (
            <span className="absolute right-0.5 top-0.5 grid min-w-4.5 place-items-center rounded-full bg-background px-1 text-[10px] font-bold leading-4.5 text-primary">
              {count}
            </span>
          )}
        </Link>
      }
    />
  );
}

export function Price({ p, big }: { p: Pick<Product, "priceCents" | "promoPriceCents">; big?: boolean }) {
  return (
    <div className={cn("flex flex-wrap items-baseline gap-x-2", big && "gap-x-3")}>
      <span className={cn("text-foreground", big ? "font-display text-[28px] leading-none" : "text-[15px] font-semibold")}>{brl(effectivePrice(p))}</span>
      {isPromo(p) && (
        <span className={cn("text-muted-foreground line-through", big ? "text-base" : "text-xs")}>{brl(p.priceCents)}</span>
      )}
    </div>
  );
}

/** Selo de desconto ou esgotado sobre a foto. */
export function PhotoBadge({ p }: { p: Product }) {
  if (p.quantity === 0)
    return (
      <span className="absolute inset-x-0 bottom-3 mx-auto w-fit rounded-full bg-background px-3 py-1 text-xs font-medium text-muted-foreground">
        Esgotado
      </span>
    );
  if (!isPromo(p)) return null;
  return (
    // etiqueta de preço pendurada: furo + cordão
    <span className="absolute bottom-3 right-2 flex items-center gap-1.5 rounded-r-md rounded-l-[3px] bg-primary py-1 pl-1.5 pr-2.5 text-xs font-semibold text-primary-foreground [clip-path:polygon(8px_0,100%_0,100%_100%,8px_100%,0_50%)]">
      <span className="ml-1 size-1.5 rounded-full bg-background" aria-hidden />
      −{discountPct(p)}%
    </span>
  );
}

export function Photo({ src, alt, className }: { src?: string; alt: string; className?: string }) {
  return (
    <div className={cn("overflow-hidden bg-muted", className)}>
      {/* eslint-disable-next-line @next/next/no-img-element -- fotos vêm prontas e redimensionadas do Storage */}
      {src && <img src={src} alt={alt} className="h-full w-full object-cover" />}
    </div>
  );
}

/** Chip selecionável (filtros, tamanhos). */
export function Chip({
  active, className, ...props
}: React.ButtonHTMLAttributes<HTMLButtonElement> & { active?: boolean }) {
  return (
    <button
      type="button"
      aria-pressed={active}
      className={cn(
        "h-9 shrink-0 rounded-full border px-4 text-sm transition-colors disabled:pointer-events-none disabled:opacity-35",
        active ? "border-primary bg-primary text-primary-foreground" : "border-input bg-background hover:bg-secondary",
        className,
      )}
      {...props}
    />
  );
}

/** Barra de ação fixa no rodapé. */
export function BottomBar({ children }: { children: ReactNode }) {
  return (
    <div className="sticky bottom-0 z-10 mt-auto space-y-2 border-t bg-background/95 p-4 pb-[max(1rem,env(safe-area-inset-bottom))] backdrop-blur">
      {children}
    </div>
  );
}
