import { Suspense } from "react";
import { Navbar } from "@/components/Navbar";
import { Wallet } from "@/components/customer/Wallet";
export const metadata = { title: "Wallet" };
export default function Page() {
  return (
    <>
      <Navbar />
      <Suspense>
        <Wallet />
      </Suspense>
    </>
  );
}
