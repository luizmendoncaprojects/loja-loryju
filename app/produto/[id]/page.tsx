import { Suspense } from "react";
import { Loading } from "@/components/ui.tsx";
import ProductView from "./view.tsx";

export default function Page() {
  return (
    <Suspense fallback={<Loading />}>
      <ProductView />
    </Suspense>
  );
}
