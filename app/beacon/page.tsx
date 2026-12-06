import { AtSign, MessageCircle, ShoppingBag } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { Awning, Logo } from "@/components/ui.tsx";
import { normalizePhone, whatsappLink } from "@/lib/logic.ts";

export const metadata: Metadata = { title: "Loryju | Links" };

const item =
  "flex min-h-16 items-center justify-center gap-3 rounded-full border-2 border-primary bg-background px-6 text-base font-semibold text-primary shadow-[0_4px_0_var(--primary)] transition-transform active:translate-y-1 active:shadow-none";

/** Página de links para a bio do Instagram. */
export default function Beacon() {
  const phone = normalizePhone(process.env.NEXT_PUBLIC_WHATSAPP ?? "");
  return (
    <main className="flex flex-1 flex-col">
      <Awning />
      <div className="flex flex-1 flex-col items-center justify-center gap-8 px-6 py-10 text-center">
        <div className="space-y-3">
          <h1 className="text-primary">
            <Logo className="text-6xl" />
          </h1>
          <p className="text-lg font-medium">Vista o seu jeito</p>
        </div>
        <nav aria-label="Links da Loryju" className="w-full space-y-4">
          <Link href="/" className={item}>
            <ShoppingBag className="size-5 shrink-0" aria-hidden /> Ver as peças no site
          </Link>
          <a href="https://www.instagram.com/loryju_/" target="_blank" rel="noopener noreferrer" className={item}>
            <AtSign className="size-5 shrink-0" aria-hidden /> Instagram @loryju_
          </a>
          {phone && (
            <a href={whatsappLink(phone)} target="_blank" rel="noopener noreferrer" className={item}>
              <MessageCircle className="size-5 shrink-0" aria-hidden /> Falar no WhatsApp
            </a>
          )}
        </nav>
      </div>
    </main>
  );
}
