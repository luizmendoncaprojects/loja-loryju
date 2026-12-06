import { Suspense } from "react";
import { Loading } from "@/components/ui.tsx";
import { Pecas } from "../telas.tsx";

export default function Page() {
  return (
    <Suspense fallback={<Loading />}>
      <Pecas />
    </Suspense>
  );
}
