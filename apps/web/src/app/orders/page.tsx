import { Navbar } from "@/components/Navbar";
import { OrderHistory } from "@/components/customer/Orders";
export const metadata = { title: "My orders" };
export default function Page() {
  return (
    <>
      <Navbar />
      <OrderHistory />
    </>
  );
}
