"use client";

import Image from "next/image";
import Link from "next/link";
import type { MouseEvent, ReactNode } from "react";
import {
  AdminTranslatedContent,
  translateAdminText,
  useAdminLanguage,
} from "@/components/admin-language";
import { ShopProduct, formatRupiah } from "@/lib/shop-data";
import { useShopStore } from "@/components/shop-store";

export type ShopIconName =
  | "home"
  | "menu"
  | "chat"
  | "receipt"
  | "heart"
  | "person"
  | "bag"
  | "search"
  | "plus"
  | "minus"
  | "arrow";

const iconPaths: Record<ShopIconName, React.ReactNode> = {
  home: <><path d="m3 10 9-7 9 7v10a1 1 0 0 1-1 1h-6v-7h-4v7H4a1 1 0 0 1-1-1z" /></>,
  menu: <><path d="M4 4l16 16M20 4 4 20M3 9h6M15 9h6M3 15h6M15 15h6" /></>,
  chat: <><path d="M4 5h16v12H9l-5 4z" /><path d="M8 9h8M8 13h5" /></>,
  receipt: <><path d="M6 3h12v18l-3-2-3 2-3-2-3 2z" /><path d="M9 8h6M9 12h6M9 16h4" /></>,
  heart: <><path d="M20.8 8.7c0 5.2-8.8 11-8.8 11s-8.8-5.8-8.8-11A4.7 4.7 0 0 1 12 6.3a4.7 4.7 0 0 1 8.8 2.4Z" /></>,
  person: <><circle cx="12" cy="8" r="4" /><path d="M4 21a8 8 0 0 1 16 0" /></>,
  bag: <><path d="M5 8h14l1 13H4z" /><path d="M9 8V6a3 3 0 0 1 6 0v2" /></>,
  search: <><circle cx="10.8" cy="10.8" r="6.8" /><path d="m16 16 5 5" /></>,
  plus: <><path d="M12 5v14M5 12h14" /></>,
  minus: <><path d="M5 12h14" /></>,
  arrow: <><path d="M19 12H5M12 19l-7-7 7-7" /></>,
};

export function ShopIcon({
  name,
  className = "size-[18px]",
}: {
  name: ShopIconName;
  className?: string;
}) {
  return (
    <svg
      aria-hidden="true"
      className={`shrink-0 ${className}`}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.7"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {iconPaths[name]}
    </svg>
  );
}

export function ShopSearch({ className = "" }: { className?: string }) {
  const { searchQuery, setSearchQuery } = useShopStore();
  const { locale } = useAdminLanguage();

  return (
    <label className={`relative ${className}`}>
      <ShopIcon
        name="search"
        className="pointer-events-none absolute left-sm top-1/2 size-[18px] -translate-y-1/2 text-text-muted"
      />
      <input
        type="search"
        value={searchQuery}
        onChange={(event) => setSearchQuery(event.target.value)}
        placeholder={translateAdminText("Search menu...", locale)}
        aria-label={translateAdminText("Search menu", locale)}
        className="h-10 w-full rounded-dialog border border-rule bg-white pl-xl pr-md text-body-md text-text placeholder:text-text-muted focus:border-olive-strong focus:outline-none focus:ring-1 focus:ring-olive-strong"
      />
    </label>
  );
}

export function ShopButton({
  children,
  href,
  onClick,
  variant = "primary",
  type = "button",
  disabled = false,
  className = "",
}: {
  children: ReactNode;
  href?: string;
  onClick?: (event: MouseEvent<HTMLButtonElement>) => void;
  variant?: "primary" | "secondary";
  type?: "button" | "submit";
  disabled?: boolean;
  className?: string;
}) {
  const style =
    variant === "primary"
      ? "border border-olive-strong bg-olive-strong text-white hover:bg-olive-strong/90"
      : "border border-rule bg-white text-text hover:bg-beige";
  const classes = `inline-flex min-h-10 items-center justify-center gap-sm rounded-control px-md py-sm text-label-md transition-colors disabled:cursor-not-allowed disabled:opacity-50 ${style} ${className}`;

  if (href) {
    return <Link href={href} className={classes}>{children}</Link>;
  }
  return <button type={type} onClick={onClick} disabled={disabled} className={classes}>{children}</button>;
}

export function ProductCard({
  product,
  compact = false,
}: {
  product: ShopProduct;
  compact?: boolean;
}) {
  const { addToCart, animateCartAdd, favorites, toggleFavorite } =
    useShopStore();
  const { locale } = useAdminLanguage();
  const favorite = favorites.includes(product.slug);

  return (
    <AdminTranslatedContent>
    <article className={`overflow-hidden rounded-panel border border-rule bg-white ${compact ? "flex items-center gap-md p-sm" : ""}`}>
      <Link
        href={`/shop/menu/${product.slug}`}
        data-product-image={product.slug}
        className={`relative block overflow-hidden bg-beige ${compact ? "size-20 shrink-0 rounded-control" : "aspect-[4/3]"}`}
      >
        <Image src={product.image} alt={product.name} fill sizes={compact ? "80px" : "(max-width: 768px) 50vw, 25vw"} className="object-cover" />
      </Link>
      <div className={`flex min-w-0 flex-1 flex-col ${compact ? "gap-xs py-xs" : "p-md"}`}>
        <div className="flex items-start justify-between gap-sm">
          <Link href={`/shop/menu/${product.slug}`} className="font-title text-section-title hover:text-olive-strong">{product.name}</Link>
          {!compact ? (
            <button type="button" aria-pressed={favorite} onClick={() => toggleFavorite(product.slug)} aria-label={favorite ? `Remove ${product.name} from favorites` : `Add ${product.name} to favorites`} className="grid size-8 shrink-0 place-items-center rounded-control border border-rule bg-white transition-transform duration-200 active:scale-90">
              <ShopIcon name="heart" className={`size-4 transition-colors duration-200 ${favorite ? "favorite-pop fill-critical text-critical" : "text-text-muted"}`} />
            </button>
          ) : null}
        </div>
        <p className="line-clamp-2 text-body-sm text-text-muted">{product.shortDescription}</p>
        <div className="mt-auto flex items-center justify-between gap-sm pt-sm">
          <span className="font-mono text-mono-sm">{formatRupiah(product.price)}</span>
          {product.available ? (
            <ShopButton
              onClick={(event) => {
                const image = Array.from(
                  event.currentTarget
                    .closest("article")
                    ?.querySelectorAll<HTMLElement>("[data-product-image]") ?? [],
                ).find((element) => element.dataset.productImage === product.slug);
                const rect = image?.getBoundingClientRect();
                if (rect) animateCartAdd(product.image, rect);
                addToCart(product.slug);
              }}
              className={compact ? "min-h-9 px-sm" : ""}
            >
              {translateAdminText("Add", locale)}
            </ShopButton>
          ) : (
            <span className="rounded-control bg-beige px-sm py-sm text-body-sm text-text-muted">{translateAdminText("Sold out", locale)}</span>
          )}
        </div>
      </div>
    </article>
    </AdminTranslatedContent>
  );
}

export function QuantityControl({
  quantity,
  onChange,
}: {
  quantity: number;
  onChange: (next: number) => void;
}) {
  const { locale } = useAdminLanguage();
  return (
    <div className="inline-flex h-10 items-center gap-md rounded-control border border-rule bg-background px-sm">
      <button type="button" aria-label={translateAdminText("Decrease quantity", locale)} onClick={() => onChange(quantity - 1)}><ShopIcon name="minus" className="size-4" /></button>
      <span className="min-w-4 text-center font-mono text-mono-sm">{quantity}</span>
      <button type="button" aria-label={translateAdminText("Increase quantity", locale)} onClick={() => onChange(quantity + 1)}><ShopIcon name="plus" className="size-4" /></button>
    </div>
  );
}

export function ShopSurface({
  children,
  className = "",
}: {
  children: ReactNode;
  className?: string;
}) {
  return <section className={`rounded-panel border border-rule bg-white p-md sm:p-lg ${className}`}>{children}</section>;
}
