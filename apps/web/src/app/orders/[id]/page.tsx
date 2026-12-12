import { Navbar } from "@/components/Navbar";
import { OrderTracking } from "@/components/customer/Orders";
export const metadata = { title: "Track order" };
export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return (
    <>
      <Navbar />
      <OrderTracking id={id} />
    </>
  );
}
