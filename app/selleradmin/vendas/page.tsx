import { Suspense } from "react";
import { Loading } from "@/components/ui.tsx";
import { Vendas } from "../telas.tsx";

export default function Page() {
  return (
    <Suspense fallback={<Loading />}>
      <Vendas />
    </Suspense>
  );
}
