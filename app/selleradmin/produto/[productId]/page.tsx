import { Suspense } from "react";
import { Loading } from "@/components/ui.tsx";
import ProductEdit from "./view.tsx";

export default function Page() {
  return (
    <Suspense fallback={<Loading />}>
      <ProductEdit />
    </Suspense>
  );
}
