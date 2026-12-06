// Regras puras da loja (sem navegador). Venda e estoque são conferidos no banco (supabase/migrations).

export type Seller = { id: string; name: string; active: boolean; createdAt: number };

export const CATEGORIES = ["Vestidos", "Blusas", "Saias", "Calças", "Shorts", "Macacões", "Conjuntos", "Acessórios"];
export const SIZES = ["PP", "P", "M", "G", "GG", "Único"];

export type Product = {
  id: string;
  name: string;
  description: string;
  category: string;
  /** Tamanhos disponíveis. Vazio = sem escolha de tamanho. */
  sizes: string[];
  photos: string[];
  priceCents: number;
  promoPriceCents?: number;
  /** shortcut: estoque total da peça, não por tamanho. Separar por tamanho se a loja pedir. */
  quantity: number;
  active: boolean;
  createdAt: number;
};

export type Sale = {
  id: string;
  productId: string;
  name: string;
  size?: string;
  qty: number;
  unitPriceCents: number;
  soldAt: number;
};

export type CartItem = { productId: string; size?: string; qty: number };

export type Db = {
  sellers: Seller[];
  products: Product[];
  /** Só a equipe recebe; na loja fica vazio. */
  sales: Sale[];
  // Só deste aparelho (continua local mesmo com Supabase):
  cart: CartItem[];
  /** Último nome informado neste aparelho, para preencher o próximo pedido. */
  customerName?: string;
};

export const isPromo = (p: Pick<Product, "priceCents" | "promoPriceCents">) =>
  p.promoPriceCents != null && p.promoPriceCents < p.priceCents;

export const effectivePrice = (p: Pick<Product, "priceCents" | "promoPriceCents">) =>
  isPromo(p) ? p.promoPriceCents! : p.priceCents;

export const discountPct = (p: Pick<Product, "priceCents" | "promoPriceCents">) =>
  isPromo(p) ? Math.round((1 - p.promoPriceCents! / p.priceCents) * 100) : 0;

export const brl = (cents: number) =>
  (cents / 100).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });

export const orderTotal = (items: { unitPriceCents: number; qty: number }[]) => items.reduce((s, i) => s + i.unitPriceCents * i.qty, 0);

// ---------- Contato (WhatsApp) ----------

/** Celular/fixo BR com DDD → só dígitos (10 ou 11), aceitando +55. Inválido → null. */
export function normalizePhone(input: string): string | null {
  let d = input.replace(/\D/g, "");
  if ((d.length === 12 || d.length === 13) && d.startsWith("55")) d = d.slice(2);
  if (d.length !== 10 && d.length !== 11) return null;
  if (d[0] === "0") return null;
  return d;
}

/** Máscara de dinheiro: os dígitos entram pelos centavos ("8990" vira "89,90"). Vazio continua vazio. */
export function maskMoney(input: string): string {
  const d = input.replace(/\D/g, "").replace(/^0+/, "").slice(0, 8);
  if (!d) return "";
  return (Number(d) / 100).toLocaleString("pt-BR", { minimumFractionDigits: 2 });
}

export const whatsappLink = (d: string) => `https://wa.me/55${d}`;

export type OrderLine = { name: string; size?: string; qty: number; unitPriceCents: number };

/** Link do WhatsApp da loja com o pedido já escrito. A cliente só precisa tocar em enviar. */
export function whatsappOrderLink(storePhone: string, customer: string, lines: OrderLine[]): string {
  const phone = normalizePhone(storePhone);
  if (!phone) throw new Error("O WhatsApp da loja não está configurado.");
  const name = customer.trim().replace(/\s+/g, " ");
  if (name.length < 2) throw new Error("Informe seu nome.");
  if (lines.length === 0) throw new Error("Carrinho vazio");
  const text = [
    "Olá! Quero solicitar estas peças:",
    "",
    ...lines.map((l) => `• ${l.qty}x ${l.name}${l.size ? ` (tam. ${l.size})` : ""}: ${brl(l.unitPriceCents * l.qty)}`),
    "",
    `Total: ${brl(lines.reduce((s, l) => s + l.unitPriceCents * l.qty, 0))}`,
    `Nome: ${name}`,
  ].join("\n");
  return `${whatsappLink(phone)}?text=${encodeURIComponent(text)}`;
}

/** Senha do painel: o que falta para ser forte (null = ok). */
export function passwordProblem(p: string): string | null {
  if (p.length < 8) return "Use pelo menos 8 caracteres.";
  if (!/[a-z]/.test(p) || !/[A-Z]/.test(p)) return "Use letras maiúsculas e minúsculas.";
  if (!/\d/.test(p)) return "Inclua pelo menos um número.";
  if (!/[^A-Za-z0-9]/.test(p)) return "Inclua um símbolo, como ! @ # ou $.";
  return null;
}

/** Números do mês corrente (fuso do aparelho): peças e valor vendidos, e peças cadastradas. */
export function monthStats(db: Pick<Db, "products" | "sales">, now = Date.now()) {
  const d = new Date(now);
  const start = new Date(d.getFullYear(), d.getMonth(), 1).getTime();
  const items = db.sales.filter((s) => s.soldAt >= start);
  const sold = items.reduce((n, i) => n + i.qty, 0);
  return { sold, totalCents: orderTotal(items), added: db.products.filter((p) => p.createdAt >= start).length };
}

// ---------- Filtros da loja ----------

export type Sort = "novidades" | "menor-preco" | "maior-preco";
export type Filters = { q: string; category: string; size: string; promo: boolean; sort: Sort };
export const NO_FILTERS: Filters = { q: "", category: "", size: "", promo: false, sort: "novidades" };

const fold = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

/** Peças visíveis na loja que passam nos filtros, já ordenadas. */
export function filterProducts(products: Product[], f: Filters): Product[] {
  const q = fold(f.q.trim());
  const list = products.filter(
    (p) =>
      p.active &&
      (!q || fold(`${p.name} ${p.category} ${p.description}`).includes(q)) &&
      (!f.category || p.category === f.category) &&
      (!f.size || p.sizes.includes(f.size)) &&
      (!f.promo || isPromo(p)),
  );
  const cmp: Record<Sort, (a: Product, b: Product) => number> = {
    novidades: (a, b) => b.createdAt - a.createdAt,
    "menor-preco": (a, b) => effectivePrice(a) - effectivePrice(b),
    "maior-preco": (a, b) => effectivePrice(b) - effectivePrice(a),
  };
  // esgotadas vão para o fim
  return list.sort((a, b) => Number(a.quantity === 0) - Number(b.quantity === 0) || cmp[f.sort](a, b));
}

// ---------- Carrinho ----------

const visible = (db: Db, productId: string) => db.products.find((p) => p.id === productId && p.active);
const sameLine = (c: CartItem, productId: string, size?: string) => c.productId === productId && c.size === size;

/** Itens do carrinho ainda válidos; a soma por peça (todos os tamanhos) fica limitada ao estoque. */
export function cleanCart(db: Db): CartItem[] {
  const used = new Map<string, number>();
  const out: CartItem[] = [];
  for (const c of db.cart) {
    const p = visible(db, c.productId);
    if (!p || (p.sizes.length ? !c.size || !p.sizes.includes(c.size) : c.size)) continue;
    const qty = Math.min(c.qty, p.quantity - (used.get(p.id) ?? 0));
    if (qty <= 0) continue;
    used.set(p.id, (used.get(p.id) ?? 0) + qty);
    out.push({ ...c, qty });
  }
  return out;
}

/** Quanto ainda cabe desta peça no carrinho, sem contar a linha (peça+tamanho) informada. */
export function roomFor(db: Db, productId: string, size?: string): number {
  const p = visible(db, productId);
  if (!p) return 0;
  const others = db.cart.filter((c) => c.productId === productId && c.size !== size).reduce((s, c) => s + c.qty, 0);
  return Math.max(0, p.quantity - others);
}

export function setCartQty(db: Db, productId: string, qty: number, size?: string): Db {
  const p = visible(db, productId);
  if (!p) return db;
  if (p.sizes.length ? !size || !p.sizes.includes(size) : size) throw new Error("Escolha um tamanho");
  const q = Math.max(0, Math.min(Math.floor(qty), roomFor(db, productId, size)));
  const exists = db.cart.some((c) => sameLine(c, productId, size));
  const line = size ? { productId, size, qty: q } : { productId, qty: q };
  const cart = exists
    ? db.cart.map((c) => (sameLine(c, productId, size) ? line : c))
    : [...db.cart, line];
  return { ...db, cart: cart.filter((c) => c.qty > 0) };
}

export function addToCart(db: Db, productId: string, size?: string): Db {
  const cur = db.cart.find((c) => sameLine(c, productId, size))?.qty ?? 0;
  return setCartQty(db, productId, cur + 1, size);
}
