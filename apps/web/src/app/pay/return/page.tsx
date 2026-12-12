import { Suspense } from "react";
import { PayReturn } from "@/components/customer/PayReturn";
export const metadata = { title: "Payment" };
export default function Page() {
  return (
    <Suspense>
      <PayReturn />
    </Suspense>
  );
}
