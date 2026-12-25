import { Suspense } from "react";
import { ShopOrderStatusScreen } from "@/components/shop-screens";

export default function ShopOrderPage(
  props: PageProps<"/shop/orders/[orderId]">,
) {
  return (
    <Suspense fallback={<p className="p-lg">Loading order status...</p>}>
      <OrderPage params={props.params} />
    </Suspense>
  );
}

async function OrderPage({
  params,
}: Pick<PageProps<"/shop/orders/[orderId]">, "params">) {
  const { orderId } = await params;
  return <ShopOrderStatusScreen orderId={orderId} />;
}
