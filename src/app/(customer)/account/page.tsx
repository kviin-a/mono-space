import type { Metadata } from "next";
import { ShopAccountScreen } from "@/components/shop-screens";

export const metadata: Metadata = {
  title: "Customer account | Mono Space Cafe",
};

export default function CustomerAccountPage() {
  return <ShopAccountScreen />;
}
