"use client";

import { useShopStore } from "@/components/shop-store";

export function ShopCartCount() {
  const { cart } = useShopStore();
  const count = cart.reduce((total, line) => total + line.quantity, 0);
  return (
    <span
      key={count}
      className="cart-count-pop grid min-w-6 place-items-center rounded-control bg-beige px-xs py-xs font-mono text-mono-sm"
    >
      {count}
    </span>
  );
}
