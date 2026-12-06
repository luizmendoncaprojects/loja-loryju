import { Suspense } from "react";
import { Loading } from "@/components/ui.tsx";
import { Conta } from "../telas.tsx";

export default function Page() {
  return (
    <Suspense fallback={<Loading />}>
      <Conta />
    </Suspense>
  );
}
