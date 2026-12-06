"use client";

// Camada de dados: Supabase. Sacola e último nome ficam só neste aparelho (localStorage).
import type { RealtimeChannel, SupabaseClient } from "@supabase/supabase-js";
import { useSyncExternalStore } from "react";
import * as L from "./logic.ts";
import type { CartItem, Db, Product, Sale, Seller } from "./logic.ts";
import { customerClient, staffClient } from "./supabase.ts";

export type Staff = Seller & { mustChangePassword: boolean };

/** O Supabase Auth pede e-mail; a tela pede só o usuário. */
const LOGIN_DOMAIN = "@loryju.local";
const toStaff = (r: Row): Staff => ({ ...toSeller(r), mustChangePassword: r.must_change_password });

// ---------- Banco → tipos da tela ----------

// eslint-disable-next-line @typescript-eslint/no-explicit-any -- linhas cruas do Supabase, convertidas logo abaixo
type Row = Record<string, any>;
const ms = (t: string) => Date.parse(t);

const toSeller = (r: Row): Seller => ({ id: r.id, name: r.name, active: r.active, createdAt: ms(r.created_at) });
const toProduct = (r: Row): Product => ({
  id: r.id, name: r.name, description: r.description, category: r.category, sizes: r.sizes, photos: r.photos,
  priceCents: r.price_cents, promoPriceCents: r.promo_price_cents ?? undefined, quantity: r.quantity,
  active: r.active, createdAt: ms(r.created_at),
});
const toSale = (r: Row): Sale => ({
  id: r.id, productId: r.product_id, name: r.name, size: r.size ?? undefined, qty: r.qty,
  unitPriceCents: r.unit_price_cents, soldAt: ms(r.sold_at),
});

type Remote = Pick<Db, "sellers" | "products" | "sales"> & {
  me: Staff | null;
};
type State = { data: Remote | null; error: string };

function fail(error: { message: string } | null): asserts error is null {
  if (error) throw new Error(error.message);
}

async function fetchAll(client: SupabaseClient, asStaff: boolean): Promise<Remote> {
  const { data: auth } = await client.auth.getSession();
  const userId = auth.session?.user.id ?? "";
  const [sellers, products] = await Promise.all([
    client.from("sellers").select("id,name,active,created_at").order("created_at"),
    client.from("products").select("*").order("created_at", { ascending: false }),
  ]);
  fail(sellers.error);
  fail(products.error);

  let me: Staff | null = null;
  if (asStaff && userId) {
    const r = await client.rpc("my_staff");
    fail(r.error);
    const row = (r.data as Row[])[0];
    if (row) me = toStaff(row);
  }

  let sales: Sale[] = [];
  if (me?.active && !me.mustChangePassword) {
    // shortcut: carrega as 1000 vendas mais recentes de uma vez; paginar quando a loja passar disso.
    const r = await client.from("sales").select("*").order("sold_at", { ascending: false }).limit(1000);
    fail(r.error);
    sales = (r.data as Row[]).map(toSale);
  }

  return {
    me, sales,
    sellers: (sellers.data as Row[]).map(toSeller),
    products: (products.data as Row[]).map(toProduct),
  };
}

/** Estado carregado do banco, atualizado em tempo real enquanto houver tela usando. */
function createRemote(getClient: () => SupabaseClient, asStaff: boolean) {
  let state: State = { data: null, error: "" };
  const listeners = new Set<() => void>();
  let stop: (() => void) | null = null;
  let seq = 0;

  const emit = (next: State) => {
    state = next;
    listeners.forEach((l) => l());
  };

  async function refresh() {
    const mine = ++seq;
    try {
      const data = await fetchAll(getClient(), asStaff);
      if (mine === seq) emit({ data, error: "" });
    } catch {
      if (mine === seq) emit({ ...state, error: "Não foi possível carregar a loja. Verifique a internet." });
    }
  }

  function start() {
    const client = getClient();
    let channel: RealtimeChannel | null = null;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const soon = () => {
      clearTimeout(timer);
      timer = setTimeout(refresh, 150);
    };
    const listen = () => {
      if (channel) void client.removeChannel(channel);
      channel = client.channel(`${asStaff ? "equipe" : "cliente"}-${Date.now()}`);
      for (const table of ["products", "sales"])
        channel.on("postgres_changes", { event: "*", schema: "public", table }, soon);
      channel.subscribe((status) => status === "SUBSCRIBED" && soon());
    };
    let user: string | undefined;
    const { data: sub } = client.auth.onAuthStateChange((_event, session) => {
      const id = session?.user.id ?? "";
      if (id === user) return;
      user = id;
      // fora do callback: chamar o Supabase aqui dentro trava o auth
      setTimeout(() => {
        listen();
        void refresh();
      });
    });
    // reconexão: ao voltar para a aba, busca o que perdeu
    const onVisible = () => document.visibilityState === "visible" && soon();
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      clearTimeout(timer);
      sub.subscription.unsubscribe();
      document.removeEventListener("visibilitychange", onVisible);
      if (channel) void client.removeChannel(channel);
    };
  }

  return {
    refresh,
    get: () => state,
    subscribe(l: () => void) {
      listeners.add(l);
      stop ??= start();
      return () => {
        listeners.delete(l);
        // adia: trocar de página desinscreve e inscreve em seguida
        setTimeout(() => {
          if (listeners.size === 0 && stop) {
            stop();
            stop = null;
          }
        }, 1000);
      };
    },
  };
}

const shop = createRemote(customerClient, false);
const panel = createRemote(staffClient, true);

const SERVER: State = { data: null, error: "" };
const useRemote = (r: typeof shop) => useSyncExternalStore(r.subscribe, r.get, () => SERVER);

// ---------- Dados deste aparelho ----------

const KEY = "loryju:aparelho";
type Local = { cart: CartItem[]; customerName?: string };
const localListeners = new Set<() => void>();
let local: Local | null = null;
const EMPTY: Local = { cart: [] };

function getLocal(): Local {
  if (local) return local;
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) ?? "null") as Local | null;
    local = Array.isArray(saved?.cart) ? saved : { cart: [] };
  } catch {
    local = { cart: [] };
  }
  return local;
}

function setLocal(next: Local) {
  local = next;
  localStorage.setItem(KEY, JSON.stringify(next));
  localListeners.forEach((l) => l());
}

function subscribeLocal(l: () => void) {
  localListeners.add(l);
  const onStorage = (e: StorageEvent) => {
    if (e.key === KEY) {
      local = null;
      l();
    }
  };
  window.addEventListener("storage", onStorage);
  return () => {
    localListeners.delete(l);
    window.removeEventListener("storage", onStorage);
  };
}

// ---------- Leitura ----------

const toDb = (r: Remote, l: Local): Db => ({
  sellers: r.sellers, products: r.products, sales: r.sales,
  cart: l.cart, customerName: l.customerName,
});

/** Visão da cliente. null enquanto carrega. */
export function useDb(): Db | null {
  const { data } = useRemote(shop);
  const l = useSyncExternalStore(subscribeLocal, getLocal, () => EMPTY);
  return data ? toDb(data, l) : null;
}

/** Visão da equipe. `me` é null se não houver login de vendedora/admin. */
export function useStaffDb(): { db: Db; me: Staff | null } | null {
  const { data } = useRemote(panel);
  return data ? { db: toDb(data, EMPTY), me: data.me } : null;
}

const noSubscribe = () => () => {};
export function useLoadError(): string {
  // só observa: não inicia a conexão que a tela não pediu
  return useSyncExternalStore(noSubscribe, () => shop.get().error || panel.get().error, () => "");
}

// ---------- Cliente ----------

function snapshot(): Db {
  const { data } = shop.get();
  if (!data) throw new Error("Aguarde a loja carregar.");
  return toDb(data, getLocal());
}

export async function addToCart(productId: string, size?: string) {
  setLocal({ ...getLocal(), cart: L.addToCart(snapshot(), productId, size).cart });
}

export async function setCartQty(productId: string, qty: number, size?: string) {
  setLocal({ ...getLocal(), cart: L.setCartQty(snapshot(), productId, qty, size).cart });
}

export function rememberName(name: string) {
  setLocal({ ...getLocal(), customerName: name.trim() });
}

export async function registerSale(productId: string, qty: number, size?: string) {
  const { error } = await staffClient().rpc("register_sale", { p_product_id: productId, p_qty: qty, p_size: size ?? null });
  fail(error);
  await panel.refresh();
}

export async function cancelSale(saleId: string) {
  const { error } = await staffClient().rpc("cancel_sale", { p_sale_id: saleId });
  fail(error);
  await panel.refresh();
}

/** Fotos novas chegam como data URL; sobem para o Storage e viram URL pública. */
async function uploadPhoto(src: string): Promise<string> {
  if (!src.startsWith("data:")) return src;
  const bucket = staffClient().storage.from("products");
  const path = `${Date.now()}-${Math.random().toString(36).slice(2, 10)}.jpg`;
  const { error } = await bucket.upload(path, await (await fetch(src)).blob(), { contentType: "image/jpeg" });
  fail(error);
  return bucket.getPublicUrl(path).data.publicUrl;
}

export async function saveProduct(p: Omit<Product, "id" | "createdAt"> & { id?: string }) {
  const row = {
    name: p.name, description: p.description, category: p.category, sizes: p.sizes,
    photos: await Promise.all(p.photos.map(uploadPhoto)),
    price_cents: p.priceCents, promo_price_cents: p.promoPriceCents ?? null, quantity: p.quantity, active: p.active,
  };
  const table = staffClient().from("products");
  const { error } = p.id ? await table.update(row).eq("id", p.id) : await table.insert(row);
  fail(error);
  await panel.refresh();
}

export async function signIn(username: string, password: string) {
  const client = staffClient();
  const email = username.trim().toLowerCase() + LOGIN_DOMAIN;
  const { error } = await client.auth.signInWithPassword({ email, password });
  if (error) throw new Error("Usuário ou senha incorretos.");
  await panel.refresh();
}

export async function signOut() {
  await staffClient().auth.signOut();
  await panel.refresh();
}

/** O banco libera o painel sozinho quando a senha muda (gatilho em auth.users). */
export async function changePassword(password: string) {
  const problem = L.passwordProblem(password);
  if (problem) throw new Error(problem);
  const { error } = await staffClient().auth.updateUser({ password });
  if (error) throw new Error("Não foi possível salvar. Use uma senha diferente da atual.");
  await panel.refresh();
}

/** Redimensiona a foto para no máx. 1200px (JPEG) antes de enviar. */
export function resizePhoto(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      const scale = Math.min(1, 1200 / Math.max(img.width, img.height));
      const c = document.createElement("canvas");
      c.width = Math.round(img.width * scale);
      c.height = Math.round(img.height * scale);
      c.getContext("2d")!.drawImage(img, 0, 0, c.width, c.height);
      URL.revokeObjectURL(img.src);
      resolve(c.toDataURL("image/jpeg", 0.8));
    };
    img.onerror = () => reject(new Error("Não foi possível ler a imagem"));
    img.src = URL.createObjectURL(file);
  });
}
