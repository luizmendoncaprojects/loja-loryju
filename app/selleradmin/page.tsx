import { Suspense } from "react";
import { Loading } from "@/components/ui.tsx";
import SellerHome from "./view.tsx";

export default function Page() {
  return (
    <Suspense fallback={<Loading />}>
      <SellerHome />
    </Suspense>
  );
}
