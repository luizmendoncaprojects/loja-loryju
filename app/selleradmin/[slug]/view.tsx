"use client";

import { Trash2 } from "lucide-react";
import { notFound, useParams } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Awning, Loading, Logo, TopBar } from "@/components/ui.tsx";
import { customerClient } from "@/lib/supabase.ts";

type Row = { id: string; username: string; name: string; must_change_password: boolean };

const PREFIX = "registering-";

/** Gestão de logins da equipe. A chave no endereço é o segredo; o banco confere o hash dela em cada chamada. */
export default function Registering() {
  const { slug } = useParams<{ slug: string }>();
  const key = slug.startsWith(PREFIX) ? slug.slice(PREFIX.length) : "";
  const [valid, setValid] = useState<boolean | null>(null);
  const [rows, setRows] = useState<Row[]>([]);
  const [error, setError] = useState("");
  const [done, setDone] = useState("");
  const [busy, setBusy] = useState(false);
  const [form, setForm] = useState({ username: "", name: "", password: "" });

  const load = useCallback(async () => {
    const { data, error } = await customerClient().rpc("admin_list_sellers", { k: key });
    if (error) setError("Não foi possível carregar a lista.");
    else setRows(data as Row[]);
  }, [key]);

  useEffect(() => {
    let live = true;
    void (async () => {
      const { data } = key ? await customerClient().rpc("admin_key_valid", { k: key }) : { data: false };
      if (!live) return;
      setValid(data === true);
      if (data === true) await load();
    })();
    return () => {
      live = false;
    };
  }, [key, load]);

  async function run(fn: () => PromiseLike<{ error: { message: string } | null }>, message: string) {
    setError("");
    setDone("");
    setBusy(true);
    const { error } = await fn();
    if (error) setError(error.message);
    else {
      setDone(message);
      await load();
    }
    setBusy(false);
    return !error;
  }

  if (valid === null) return <Loading />;
  if (!valid) notFound();

  return (
    <>
      <TopBar title={<Logo small />} />
      <Awning />
      <main className="space-y-8 px-5 py-6">
        <form
          className="space-y-4"
          onSubmit={async (e) => {
            e.preventDefault();
            const ok = await run(
              () => customerClient().rpc("admin_create_seller", { k: key, p_username: form.username, p_name: form.name, p_password: form.password }),
              "Usuário criado. No primeiro acesso ele escolhe uma senha forte.",
            );
            if (ok) setForm({ username: "", name: "", password: "" });
          }}
        >
          <h1 className="font-display text-2xl">Novo usuário</h1>
          <div className="space-y-2">
            <Label htmlFor="u">Usuário</Label>
            <Input id="u" className="h-12" autoCapitalize="none" autoCorrect="off" required value={form.username} onChange={(e) => setForm({ ...form, username: e.target.value })} />
          </div>
          <div className="space-y-2">
            <Label htmlFor="n">Nome</Label>
            <Input id="n" className="h-12" required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
          </div>
          <div className="space-y-2">
            <Label htmlFor="p">Senha provisória</Label>
            <Input id="p" className="h-12" autoComplete="off" required minLength={6} value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} />
          </div>
          {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
          {done && <p role="status" className="text-sm font-medium text-primary">{done}</p>}
          <Button type="submit" className="h-12 w-full rounded-full text-base" disabled={busy}>Criar usuário</Button>
        </form>

        <section className="space-y-2">
          <h2 className="font-display text-2xl">Usuários</h2>
          <ul className="divide-y">
            {rows.map((r) => (
              <li key={r.id} className="flex items-center gap-3 py-2">
                <p className="min-w-0 flex-1 text-sm">
                  <span className="font-medium">{r.username}</span> · {r.name}
                  {r.must_change_password && <span className="block text-xs text-muted-foreground">Ainda não trocou a senha</span>}
                </p>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  className="size-11 rounded-full"
                  aria-label={`Apagar ${r.username}`}
                  disabled={busy}
                  onClick={() => {
                    if (confirm(`Apagar o usuário ${r.username}? Ele perde o acesso e isso não pode ser desfeito.`))
                      void run(() => customerClient().rpc("admin_delete_seller", { k: key, p_id: r.id }), "Usuário apagado.");
                  }}
                >
                  <Trash2 />
                </Button>
              </li>
            ))}
          </ul>
        </section>
      </main>
    </>
  );
}
