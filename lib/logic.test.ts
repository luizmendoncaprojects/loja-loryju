import { test } from "node:test";
import assert from "node:assert/strict";
import {
  addToCart, filterProducts, NO_FILTERS, maskMoney, monthStats, normalizePhone, passwordProblem, setCartQty, whatsappOrderLink,
  type Db, type Product,
} from "./logic.ts";

const product = (id: string, quantity: number, extra: Partial<Product> = {}): Product => ({
  id, name: id, description: "", category: "Blusas", sizes: [], photos: [], priceCents: 1000, quantity,
  active: true, createdAt: 0, ...extra,
});

const base = (): Db => ({
  sellers: [{ id: "s1", name: "Ana", active: true, createdAt: 0 }],
  products: [
    product("a", 2),
    product("b", 1, { promoPriceCents: 700 }),
    product("off", 5, { active: false }),
    product("v", 3, { sizes: ["P", "M"], category: "Vestidos" }),
  ],
  sales: [],
  cart: [],
});

test("carrinho limita ao estoque e ignora peça inativa", () => {
  let db = base();
  db = addToCart(addToCart(addToCart(db, "a"), "a"), "a");
  assert.deepEqual(db.cart, [{ productId: "a", qty: 2 }]);
  assert.deepEqual(addToCart(db, "off").cart, db.cart);
  assert.deepEqual(setCartQty(db, "a", 0).cart, []);
});

test("tamanho: obrigatório quando a peça tem tamanhos; estoque somado entre tamanhos", () => {
  const db = base();
  assert.throws(() => addToCart(db, "v"), /Escolha um tamanho/);
  assert.throws(() => addToCart(db, "v", "GG"), /Escolha um tamanho/);
  const c = setCartQty(setCartQty(db, "v", 2, "P"), "v", 5, "M");
  assert.deepEqual(c.cart, [{ productId: "v", size: "P", qty: 2 }, { productId: "v", size: "M", qty: 1 }]);
});

test("filtros: busca sem acento, categoria, tamanho, promoção, ordem e esgotadas no fim", () => {
  const ps = [
    product("Calça", 1, { name: "Calça Linho", category: "Calças", priceCents: 5000, createdAt: 1 }),
    product("Vest", 0, { name: "Vestido", category: "Vestidos", sizes: ["M"], priceCents: 100, createdAt: 3 }),
    product("Promo", 1, { name: "Blusa", promoPriceCents: 500, priceCents: 900, createdAt: 2 }),
    product("Off", 1, { active: false }),
  ];
  const ids = (f: Partial<typeof NO_FILTERS>) => filterProducts(ps, { ...NO_FILTERS, ...f }).map((p) => p.id);
  assert.deepEqual(ids({}), ["Promo", "Calça", "Vest"]);
  assert.deepEqual(ids({ q: "calca" }), ["Calça"]);
  assert.deepEqual(ids({ category: "Vestidos" }), ["Vest"]);
  assert.deepEqual(ids({ size: "M" }), ["Vest"]);
  assert.deepEqual(ids({ promo: true }), ["Promo"]);
  assert.deepEqual(ids({ sort: "maior-preco" }), ["Calça", "Promo", "Vest"]);
});

test("número da loja: valida DDD e aceita +55", () => {
  assert.equal(normalizePhone("+55 (11) 98765-4321"), "11987654321");
  assert.equal(normalizePhone("98765-4321"), null);
});

test("pedido pelo WhatsApp: peça, tamanho, valor, total e nome", () => {
  const link = whatsappOrderLink("11987654321", "  Ana  ", [
    { name: "Blusa & Cia", size: "M", qty: 2, unitPriceCents: 2500 },
    { name: "Saia", qty: 1, unitPriceCents: 1000 },
  ]);
  const url = new URL(link);
  assert.equal(url.origin + url.pathname, "https://wa.me/5511987654321");
  const text = url.searchParams.get("text")!.replace(/\u00a0/g, " ");
  assert.equal(text, "Olá! Quero solicitar estas peças:\n\n• 2x Blusa & Cia (tam. M): R$ 50,00\n• 1x Saia: R$ 10,00\n\nTotal: R$ 60,00\nNome: Ana");
  assert.throws(() => whatsappOrderLink("", "Ana", [{ name: "a", qty: 1, unitPriceCents: 1 }]), /não está configurado/);
  assert.throws(() => whatsappOrderLink("11987654321", " ", [{ name: "a", qty: 1, unitPriceCents: 1 }]), /nome/);
});

test("senha forte", () => {
  assert.match(passwordProblem("Ab1!")!, /8 caracteres/);
  assert.match(passwordProblem("abcdefg1!")!, /maiúsculas/);
  assert.match(passwordProblem("Abcdefgh!")!, /número/);
  assert.match(passwordProblem("Abcdefg1")!, /símbolo/);
  assert.equal(passwordProblem("Abcdefg1!"), null);
});

test("números do mês: só vendas e cadastros do mês corrente", () => {
  const now = new Date(2026, 11, 15).getTime();
  const last = new Date(2026, 10, 30).getTime();
  const sale = (soldAt: number) => ({ id: "s", productId: "a", name: "a", qty: 2, unitPriceCents: 5, soldAt });
  const db = { products: [product("n", 1, { createdAt: now }), product("v", 1, { createdAt: last })], sales: [sale(now), sale(last)] };
  assert.deepEqual(monthStats(db, now), { sold: 2, totalCents: 10, added: 1 });
});

test("máscaras se ajustam enquanto digita", () => {
  assert.equal(maskMoney("8"), "0,08");
  assert.equal(maskMoney("8990"), "89,90");
  assert.equal(maskMoney("129990"), "1.299,90");
  assert.equal(maskMoney("0,00"), "");
});
