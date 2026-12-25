import { Suspense } from "react";
import { ShopProductScreen } from "@/components/shop-screens";

export default function ShopProductPage(
  props: PageProps<"/shop/menu/[slug]">,
) {
  return (
    <Suspense fallback={<p className="p-lg">Loading product...</p>}>
      <ProductPage params={props.params} />
    </Suspense>
  );
}

async function ProductPage({
  params,
}: Pick<PageProps<"/shop/menu/[slug]">, "params">) {
  const { slug } = await params;
  return <ShopProductScreen slug={slug} />;
}
