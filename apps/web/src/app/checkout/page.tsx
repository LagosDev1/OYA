import { Navbar } from "@/components/Navbar";
import { Checkout } from "@/components/customer/Checkout";
export const metadata = { title: "Checkout" };
export default function Page() {
  return (
    <>
      <Navbar />
      <Checkout />
    </>
  );
}
