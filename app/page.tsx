import { Suspense } from "react";
import { Loading } from "@/components/ui.tsx";
import Shop from "./shop.tsx";

export default function Page() {
  return (
    <Suspense fallback={<Loading />}>
      <Shop />
    </Suspense>
  );
}
