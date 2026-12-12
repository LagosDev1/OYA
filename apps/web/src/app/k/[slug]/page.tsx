import { Navbar } from "@/components/Navbar";
import { KitchenPage } from "@/components/customer/KitchenPage";

export default async function Page({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  return (
    <>
      <Navbar />
      <KitchenPage slug={slug} />
    </>
  );
}
