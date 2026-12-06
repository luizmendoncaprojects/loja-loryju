import type { Metadata } from "next";
import { Suspense } from "react";
import { Loading } from "@/components/ui.tsx";
import Registering from "./view.tsx";

export const metadata: Metadata = { title: "Loryju", robots: { index: false, follow: false } };

export default function Page() {
  return (
    <Suspense fallback={<Loading />}>
      <Registering />
    </Suspense>
  );
}
