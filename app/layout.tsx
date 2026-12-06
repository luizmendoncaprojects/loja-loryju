import type { Metadata, Viewport } from "next";
import { Figtree, Shrikhand } from "next/font/google";
import "./globals.css";

const sans = Figtree({ variable: "--font-sans", subsets: ["latin"] });
const display = Shrikhand({ variable: "--font-display", subsets: ["latin"], weight: "400" });

export const metadata: Metadata = {
  title: "Loryju",
  description: "Vitrine da Loryju: escolha suas peças e peça pelo WhatsApp",
};

export const viewport: Viewport = {
  themeColor: "#0B6B3A",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="pt-BR" className={`${sans.variable} ${display.variable} h-full antialiased`}>
      <body className="dots min-h-full bg-secondary font-sans">
        <div className="mx-auto flex min-h-dvh w-full max-w-md flex-col bg-background dots">{children}</div>
      </body>
    </html>
  );
}
