"use client";

import { ImagePlus, X } from "lucide-react";
import { useParams, useRouter } from "next/navigation";
import { useState } from "react";
import { PostMaker } from "@/components/PostMaker.tsx";
import { SellSheet } from "@/components/SellSheet.tsx";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { BottomBar, Chip, Empty, Photo, TopBar } from "@/components/ui.tsx";
import { brl, CATEGORIES, maskMoney, SIZES, type Product, type Sale } from "@/lib/logic.ts";
import { resizePhoto, saveProduct } from "@/lib/store.ts";
import { SellerGate } from "../../gate.tsx";

const MAX_PHOTOS = 4;

/** "1.299,90" | "89,9" | "89.90" → centavos; vazio → null. */
function toCents(v: string): number | null {
  const s = v.trim();
  if (!s) return null;
  const n = Number(s.includes(",") ? s.replace(/\./g, "").replace(",", ".") : s);
  return Number.isFinite(n) ? Math.round(n * 100) : NaN;
}
const fromCents = (c?: number) => (c == null ? "" : maskMoney(String(c)));

export default function ProductEdit() {
  const { productId } = useParams<{ productId: string }>();
  return (
    <SellerGate>
      {(db) => {
        const product = db.products.find((p) => p.id === productId);
        const back = "/selleradmin";
        if (productId !== "novo" && !product)
          return (
            <>
              <TopBar back={back} title="Peça" />
              <Empty title="Peça não encontrada" />
            </>
          );
        return <Form key={productId} product={product} sales={db.sales.filter((s) => s.productId === productId)} back={back} />;
      }}
    </SellerGate>
  );
}

function Form({ product, sales, back }: { product?: Product; sales: Sale[]; back: string }) {
  const router = useRouter();
  const [photos, setPhotos] = useState(product?.photos ?? []);
  const [name, setName] = useState(product?.name ?? "");
  const [description, setDescription] = useState(product?.description ?? "");
  const [category, setCategory] = useState(product?.category ?? "");
  const [sizes, setSizes] = useState<string[]>(product?.sizes ?? []);
  const [price, setPrice] = useState(fromCents(product?.priceCents));
  const [promo, setPromo] = useState(fromCents(product?.promoPriceCents));
  const [quantity, setQuantity] = useState(String(product?.quantity ?? 1));
  // venda (aqui ou em outro aparelho) muda o estoque: o campo acompanha, senão "Salvar" desfaria a baixa
  const [stock, setStock] = useState(product?.quantity);
  if (product && product.quantity !== stock) {
    setStock(product.quantity);
    setQuantity(String(product.quantity));
  }
  const [active, setActive] = useState(product?.active ?? true);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const priceC = toCents(price);
  const promoC = toCents(promo);
  const previewPromo = !!priceC && !!promoC && promoC < priceC;

  async function addPhotos(files: FileList | null) {
    if (!files) return;
    setError("");
    try {
      const room = MAX_PHOTOS - photos.length;
      const added = await Promise.all(Array.from(files).slice(0, room).map(resizePhoto));
      setPhotos((p) => [...p, ...added].slice(0, MAX_PHOTOS));
    } catch (e) {
      setError((e as Error).message);
    }
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const qty = Number(quantity);
    if (!name.trim()) return setError("Informe o nome da peça.");
    if (!category) return setError("Escolha a categoria.");
    if (!priceC || Number.isNaN(priceC) || priceC <= 0) return setError("Informe um preço válido.");
    if (promoC != null && (Number.isNaN(promoC) || promoC <= 0 || promoC >= priceC))
      return setError("O preço promocional deve ser menor que o preço.");
    if (!quantity || !Number.isInteger(qty) || qty < 0) return setError("Quantidade deve ser um número inteiro (0 ou mais).");
    setBusy(true);
    try {
      await saveProduct({
        id: product?.id,
        name: name.trim(),
        description: description.trim(),
        category,
        sizes: SIZES.filter((s) => sizes.includes(s)),
        photos,
        priceCents: priceC,
        promoPriceCents: promoC ?? undefined,
        quantity: qty,
        active,
      });
      router.push(back);
    } catch (err) {
      setError((err as Error).message);
      setBusy(false);
    }
  }

  const input = "h-11 rounded-xl";
  return (
    <>
      <TopBar back={back} title={product ? "Editar peça" : "Nova peça"} right={product && <PostMaker product={product} />} />
      <form id="product-form" onSubmit={submit} className="flex flex-1 flex-col gap-6 px-4 py-5">
        <section className="space-y-2">
          <Label>
            Fotos <span className="font-normal text-muted-foreground">({photos.length}/{MAX_PHOTOS})</span>
          </Label>
          <div className="grid grid-cols-4 gap-2">
            {photos.map((src, i) => (
              <div key={i} className="relative">
                <Photo src={src} alt={`Foto ${i + 1}`} className="arch-3-4" />
                {i === 0 && (
                  <span className="absolute bottom-1 left-1 rounded-full bg-background/90 px-1.5 text-[10px] font-medium">Capa</span>
                )}
                <button
                  type="button"
                  aria-label={`Remover foto ${i + 1}`}
                  onClick={() => setPhotos((p) => p.filter((_, j) => j !== i))}
                  className="absolute right-1 top-1 grid size-6 place-items-center rounded-full bg-background/90"
                >
                  <X className="size-3.5" />
                </button>
              </div>
            ))}
            {photos.length < MAX_PHOTOS && (
              <label className="arch-3-4 flex cursor-pointer flex-col items-center justify-center gap-1 border-2 border-dashed border-primary/30 bg-secondary/50 text-xs text-primary">
                <ImagePlus className="size-5" />
                Adicionar
                <input type="file" accept="image/*" multiple className="sr-only" onChange={async (e) => {
                  const input = e.target;
                  await addPhotos(input.files);
                  input.value = ""; // permite escolher a mesma foto de novo
                }} />
              </label>
            )}
          </div>
          <p className="text-xs text-muted-foreground">
            Até {MAX_PHOTOS} fotos. Dá para escolher várias de uma vez; a primeira é a capa.
          </p>
        </section>

        <div className="space-y-2">
          <Label htmlFor="name">Nome</Label>
          <Input id="name" className={input} value={name} onChange={(e) => setName(e.target.value)} placeholder="Ex.: Vestido Midi Floral" />
        </div>

        <div className="space-y-2">
          <Label>Categoria</Label>
          <Select value={category} onValueChange={setCategory}>
            <SelectTrigger className="h-11 w-full rounded-xl data-[size=default]:h-11">
              <SelectValue placeholder="Escolha a categoria" />
            </SelectTrigger>
            <SelectContent>
              {CATEGORIES.map((c) => (
                <SelectItem key={c} value={c}>{c}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <div className="space-y-2">
          <Label>Tamanhos disponíveis</Label>
          <div className="flex flex-wrap gap-2">
            {SIZES.map((s) => (
              <Chip
                key={s}
                active={sizes.includes(s)}
                onClick={() => setSizes((cur) => (cur.includes(s) ? cur.filter((x) => x !== s) : [...cur, s]))}
                className="min-w-12"
              >
                {s}
              </Chip>
            ))}
          </div>
          <p className="text-xs text-muted-foreground">Sem tamanho marcado, a cliente não precisa escolher.</p>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div className="space-y-2">
            <Label htmlFor="price">Preço (R$)</Label>
            <Input id="price" className={input} inputMode="decimal" placeholder="89,90" value={price} onChange={(e) => setPrice(maskMoney(e.target.value))} />
          </div>
          <div className="space-y-2">
            <Label htmlFor="promo">Promoção (R$)</Label>
            <Input id="promo" className={input} inputMode="decimal" placeholder="opcional" value={promo} onChange={(e) => setPromo(maskMoney(e.target.value))} />
          </div>
        </div>
        {previewPromo && (
          <p className="-mt-3 rounded-xl bg-secondary px-3 py-2 text-sm text-secondary-foreground">
            Na loja: De <s>{brl(priceC!)}</s> por <strong>{brl(promoC!)}</strong>
          </p>
        )}

        <div className="space-y-2">
          <Label htmlFor="qty">Quantidade em estoque</Label>
          <Input id="qty" className={input} inputMode="numeric" value={quantity} onChange={(e) => setQuantity(e.target.value.replace(/\D/g, "").slice(0, 4))} />
        </div>

        <div className="space-y-2">
          <Label htmlFor="desc">Descrição</Label>
          <Textarea id="desc" className="min-h-24 rounded-xl" value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Tecido, caimento, medidas…" />
        </div>

        <Label className="flex items-center gap-3 rounded-xl border p-3 font-normal">
          <Checkbox checked={active} onCheckedChange={(v) => setActive(v === true)} />
          <span>
            <span className="block font-medium">Visível na loja</span>
            <span className="text-xs text-muted-foreground">Desmarque para esconder sem apagar.</span>
          </span>
        </Label>
        {error && <p className="text-sm text-destructive">{error}</p>}
      </form>
      <BottomBar>
        <div className="flex gap-2">
          {product && <SellSheet product={product} sales={sales} />}
          <Button type="submit" form="product-form" disabled={busy} className="h-12 flex-1 rounded-full text-base">
            Salvar peça
          </Button>
        </div>
      </BottomBar>
    </>
  );
}
