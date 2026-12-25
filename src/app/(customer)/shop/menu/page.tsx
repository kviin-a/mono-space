import { Suspense } from "react";
import { ShopMenuScreen } from "@/components/shop-screens";

export default function ShopMenuPage(props: PageProps<"/shop/menu">) {
  return (
    <Suspense fallback={<p className="p-lg">Loading menu...</p>}>
      <MenuPage searchParams={props.searchParams} />
    </Suspense>
  );
}

async function MenuPage({
  searchParams,
}: Pick<PageProps<"/shop/menu">, "searchParams">) {
  const { category } = await searchParams;
  return (
    <ShopMenuScreen
      initialCategory={typeof category === "string" ? category : undefined}
    />
  );
}
