"use client";

import { useState, type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Awning, Empty, Loading, Logo, TopBar } from "@/components/ui.tsx";
import type { Db, Seller } from "@/lib/logic.ts";
import { changePassword, signIn, signOut, useStaffDb } from "@/lib/store.ts";

function Form({
  title, hint, button, onSubmit, children,
}: {
  title: string;
  hint?: string;
  button: string;
  onSubmit: () => Promise<void>;
  children: ReactNode;
}) {
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  return (
    <>
      <TopBar title={<Logo small />} />
      <Awning />
      <form
        className="space-y-4 px-5 py-8"
        onSubmit={async (e) => {
          e.preventDefault();
          setError("");
          setBusy(true);
          try {
            await onSubmit();
          } catch (err) {
            setError((err as Error).message);
          }
          setBusy(false);
        }}
      >
        <h1 className="font-display text-3xl text-primary">{title}</h1>
        {hint && <p className="text-sm text-muted-foreground">{hint}</p>}
        {children}
        {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
        <Button type="submit" className="h-12 w-full rounded-full text-base" disabled={busy}>
          {button}
        </Button>
      </form>
    </>
  );
}

function Field({ id, label, onValue, ...props }: React.ComponentProps<"input"> & { id: string; label: string; onValue: (v: string) => void }) {
  return (
    <div className="space-y-2">
      <Label htmlFor={id}>{label}</Label>
      <Input id={id} className="h-11 rounded-xl" onChange={(e) => onValue(e.target.value)} required {...props} />
    </div>
  );
}

function Login() {
  const [user, setUser] = useState("");
  const [password, setPassword] = useState("");
  return (
    <Form title="Área da vendedora" button="Entrar" onSubmit={() => signIn(user, password)}>
      <Field id="user" label="Usuário" autoComplete="username" autoCapitalize="none" value={user} onValue={setUser} />
      <Field id="password" label="Senha" type="password" autoComplete="current-password" value={password} onValue={setPassword} />
    </Form>
  );
}

function FirstAccess() {
  const [password, setPassword] = useState("");
  const [again, setAgain] = useState("");
  return (
    <Form
      title="Crie sua senha"
      hint="Primeiro acesso: troque a senha inicial. Use 8 caracteres ou mais, com maiúscula, minúscula, número e símbolo."
      button="Salvar senha"
      onSubmit={async () => {
        if (password !== again) throw new Error("As senhas não são iguais.");
        await changePassword(password);
      }}
    >
      <Field id="new" label="Nova senha" type="password" autoComplete="new-password" value={password} onValue={setPassword} />
      <Field id="again" label="Repita a senha" type="password" autoComplete="new-password" value={again} onValue={setAgain} />
    </Form>
  );
}

/** Login do painel. A proteção dos dados é feita pelo banco, não por esta tela. */
export function SellerGate({ children }: { children: (db: Db, seller: Seller) => ReactNode }) {
  const staff = useStaffDb();
  if (!staff)
    return (
      <>
        <TopBar title={<Logo small />} />
        <Loading />
      </>
    );
  const { db, me } = staff;
  if (!me) return <Login />;
  if (!me.active)
    return (
      <>
        <TopBar title={<Logo small />} />
        <Empty title="Acesso desativado">
          <Button variant="outline" className="rounded-full" onClick={signOut}>Sair</Button>
        </Empty>
      </>
    );
  if (me.mustChangePassword) return <FirstAccess />;
  return <>{children(db, me)}</>;
}
