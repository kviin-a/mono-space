"use client";

import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import {
  ProductCard,
  QuantityControl,
  ShopButton,
  ShopIcon,
  ShopSurface,
  type ShopIconName,
} from "@/components/shop-ui";
import { useShopStore } from "@/components/shop-store";
import {
  formatRupiah,
  shopCategories,
  shopProducts,
} from "@/lib/shop-data";

const categories = ["All", "Coffee", "Non-coffee", "Tea", "Pastry", "Light meals"];

export function ShopHomeScreen() {
  const { products, searchQuery } = useShopStore();
  const [activeCategory, setActiveCategory] = useState<string | null>(null);
  const normalizedQuery = searchQuery.trim().toLowerCase();
  const popular = products.filter((product) => {
    const matchesCategory =
      activeCategory === null || product.category === activeCategory;
    const matchesSearch =
      normalizedQuery.length === 0 ||
      `${product.name} ${product.category}`.toLowerCase().includes(normalizedQuery);
    return product.featured && matchesCategory && matchesSearch;
  });

  return (
    <main className="flex flex-col gap-xl px-md py-lg sm:px-lg xl:px-xl">
      <section
        aria-label="Featured drink"
        className="grid grid-cols-1 overflow-hidden rounded-panel border border-rule bg-white lg:grid-cols-2"
      >
        <div className="flex flex-col items-start justify-center gap-md p-lg sm:p-xl">
          <span className="text-label-md text-olive-strong">Mono Space Cafe</span>
          <h1 className="font-title text-page-title text-text">
            Your coffee, ready when you arrive
          </h1>
          <p className="w-full max-w-[448px] text-body-md text-text-muted">
            Prepared fresh when you place your order for counter pickup or table
            service.
          </p>
          <ShopButton href="#popular-today">Order now</ShopButton>
        </div>
        <div className="relative min-h-[260px] bg-beige lg:min-h-[320px]">
          <Image
            src="/customer/image_1.png"
            alt="Iced palm sugar latte in a clear glass at the cafe"
            fill
            preload
            sizes="(max-width: 1024px) 100vw, 50vw"
            className="object-cover"
          />
        </div>
      </section>

      <section aria-labelledby="categories-heading" className="flex flex-col gap-md">
        <div className="flex items-baseline justify-between">
          <h2
            id="categories-heading"
            className="font-title text-section-title text-text"
          >
            Categories
          </h2>
          <button
            type="button"
            hidden={activeCategory === null}
            onClick={() => setActiveCategory(null)}
            className="text-label-md text-olive-strong hover:underline"
          >
            Show all
          </button>
        </div>
        <div className="grid grid-cols-2 gap-md sm:grid-cols-3 lg:grid-cols-5">
          {shopCategories.map((category) => {
            const isActive = activeCategory === category.name;
            return (
              <button
                key={category.name}
                type="button"
                aria-pressed={isActive}
                onClick={() =>
                  setActiveCategory(isActive ? null : category.name)
                }
                className={`flex items-center gap-sm rounded-panel border p-sm text-left transition-colors ${
                  isActive
                    ? "border-olive-strong bg-beige"
                    : "border-rule bg-white hover:bg-beige/50"
                }`}
              >
                <span className="relative size-12 shrink-0 overflow-hidden rounded-control bg-beige">
                  <Image
                    src={category.image}
                    alt=""
                    fill
                    sizes="48px"
                    className="object-cover"
                  />
                </span>
                <span className="text-label-md text-text">{category.name}</span>
              </button>
            );
          })}
        </div>
      </section>

      <section
        id="popular-today"
        aria-labelledby="popular-heading"
        className="flex flex-col gap-md"
      >
        <h2
          id="popular-heading"
          className="font-title text-section-title text-text"
        >
          Popular today
        </h2>
        {popular.length > 0 ? (
          <div className="grid grid-cols-1 gap-md sm:grid-cols-2 lg:grid-cols-4">
            {popular.map((product) => (
              <ProductCard key={product.slug} product={product} />
            ))}
          </div>
        ) : (
          <p className="rounded-panel border border-rule bg-white py-lg text-center text-body-md text-text-muted">
            No items match your search. Clear the search or select another
            category.
          </p>
        )}
      </section>
    </main>
  );
}

export function ShopMenuScreen({ initialCategory }: { initialCategory?: string }) {
  const { cart, products, searchQuery } = useShopStore();
  const [category, setCategory] = useState(() =>
    categories.includes(initialCategory ?? "") ? initialCategory ?? "All" : "All",
  );
  const filtered = products.filter((product) => {
    const matchesCategory = category === "All" || product.category === category;
    const matchesSearch = `${product.name} ${product.description}`
      .toLowerCase()
      .includes(searchQuery.trim().toLowerCase());
    return matchesCategory && matchesSearch;
  });
  const cartCount = cart.reduce((total, item) => total + item.quantity, 0);
  const cartTotal = cart.reduce((total, line) => {
    const product = products.find((item) => item.slug === line.slug);
    return total + (line.unitPrice ?? product?.price ?? 0) * line.quantity;
  }, 0);

  return (
    <main className="grid gap-lg px-md py-lg sm:px-lg xl:grid-cols-[minmax(0,1fr)_320px]">
      <section className="min-w-0 space-y-md">
        <div className="flex items-baseline justify-between"><h1 className="font-title text-page-title">Menu</h1><span className="font-mono text-mono-sm text-text-muted">{filtered.length} items</span></div>
        <div className="flex gap-sm overflow-x-auto pb-xs">
          {categories.map((item) => <button key={item} type="button" onClick={() => setCategory(item)} className={`shrink-0 rounded-control border px-md py-sm text-body-sm ${category === item ? "border-olive-strong bg-olive-strong text-white" : "border-rule bg-white"}`}>{item}</button>)}
        </div>
        <div className="grid gap-md sm:grid-cols-2 2xl:grid-cols-3">
          {filtered.map((product) => <ProductCard key={product.slug} product={product} />)}
        </div>
        {filtered.length === 0 ? <EmptyState title="No menu items found" detail="Try another category or search term." href="/shop/menu" action="Reset filters" /> : null}
      </section>
      <aside className="hidden h-fit rounded-panel border border-rule bg-white p-lg xl:block">
        <div className="flex items-baseline justify-between border-b border-rule pb-sm"><h2 className="font-title text-section-title">Your order</h2><span className="font-mono text-mono-sm text-text-muted">{cartCount} items</span></div>
        {cart.length ? <div className="divide-y divide-rule">{cart.map((line) => {
          const product = products.find((item) => item.slug === line.slug);
          if (!product) return null;
          const unitPrice = line.unitPrice ?? product.price;
          return <div key={`${line.slug}-${line.options ?? ""}`} className="flex justify-between gap-sm py-sm text-body-sm"><span>{product.name}<span className="block font-mono text-mono-sm text-text-muted">{line.quantity} × {formatRupiah(unitPrice)}</span></span><span className="font-mono text-mono-sm">{formatRupiah(unitPrice * line.quantity)}</span></div>;
        })}</div> : <p className="py-md text-body-sm text-text-muted">Your cart is empty.</p>}
        <div className="flex items-center justify-between border-t border-rule py-md"><span className="text-body-sm">Total</span><strong className="font-mono text-mono-lg">{formatRupiah(cartTotal)}</strong></div>
        <ShopButton href="/shop/cart" className="w-full">Go to checkout</ShopButton>
      </aside>
      {cartCount > 0 ? <div className="fixed inset-x-0 bottom-[56px] z-20 flex items-center justify-between border-t border-rule bg-beige px-md py-sm lg:bottom-0 lg:left-[224px] xl:hidden"><span className="text-body-sm">{cartCount} items in cart<br /><strong className="font-mono text-mono-sm">{formatRupiah(cartTotal)}</strong></span><ShopButton href="/shop/cart">View cart</ShopButton></div> : null}
    </main>
  );
}

export function ShopProductScreen({ slug }: { slug: string }) {
  const router = useRouter();
  const { addToCart, animateCartAdd, favorites, isReady, products, toggleFavorite } =
    useShopStore();
  const product = products.find((item) => item.slug === slug);
  const [size, setSize] = useState("Regular");
  const [temperature, setTemperature] = useState("Iced");
  const [sugar, setSugar] = useState("Normal sugar");
  const [milk, setMilk] = useState("Fresh milk");
  const [note, setNote] = useState("");
  const [quantity, setQuantity] = useState(1);

  if (!product) {
    if (!isReady) {
      return <main className="px-md py-2xl"><p className="text-body-md text-text-muted">Loading menu item...</p></main>;
    }
    return <main className="px-md py-2xl"><EmptyState title="Menu item not found" detail="This item may no longer be on the menu." href="/shop/menu" action="Browse menu" /></main>;
  }

  const extra = (size === "Large" ? 6000 : 0) + (milk === "Oat milk" ? 8000 : 0);
  const price = product.price + extra;
  const isFavorite = favorites.includes(product.slug);
  const options = `${size}, ${temperature}, ${sugar}, ${milk}${note ? ` · ${note}` : ""}`;
  const optionButtons = (
    choices: string[],
    selected: string,
    setSelected: (value: string) => void,
  ) => (
    <div className="mt-xs flex flex-wrap gap-sm">
      {choices.map((choice) => <button key={choice} type="button" onClick={() => setSelected(choice)} className={`rounded-control border px-md py-sm text-body-sm ${selected === choice ? "border-olive-strong bg-beige" : "border-rule bg-background"}`}>{choice}</button>)}
    </div>
  );

  return (
    <main className="space-y-md px-md py-lg sm:px-lg">
      <Link href="/shop/menu" className="inline-flex items-center gap-sm text-body-sm text-olive-strong"><ShopIcon name="arrow" className="size-4 rotate-180" />Back to Menu</Link>
      <div className="grid items-start gap-lg lg:grid-cols-2">
        <div
          data-product-image={product.slug}
          className="relative aspect-[4/3] overflow-hidden rounded-panel bg-beige"
        >
          <Image src={product.image} alt={product.name} fill priority sizes="(max-width: 1024px) 100vw, 50vw" className="object-cover" />
          <button type="button" aria-pressed={isFavorite} aria-label={isFavorite ? "Remove from favorites" : "Add to favorites"} onClick={() => toggleFavorite(product.slug)} className="absolute right-md top-md grid size-10 place-items-center rounded-control border border-rule bg-white transition-transform duration-200 active:scale-90"><ShopIcon name="heart" className={`size-5 transition-colors duration-200 ${isFavorite ? "favorite-pop fill-critical text-critical" : "text-text-muted"}`} /></button>
        </div>
        <section className="space-y-md rounded-panel border border-rule bg-white p-md sm:p-lg">
          <div><h1 className="font-title text-page-title">{product.name}</h1><p className="mt-xs text-body-md text-text-muted">{product.description}</p><strong className="mt-md block font-mono text-mono-lg">{formatRupiah(price)}</strong></div>
          <div className="space-y-md border-t border-rule pt-md">
            <fieldset><legend className="text-body-sm">Size</legend>{optionButtons(["Regular", "Large"], size, setSize)}</fieldset>
            <fieldset><legend className="text-body-sm">Temperature</legend>{optionButtons(["Iced", "Hot"], temperature, setTemperature)}</fieldset>
            <fieldset><legend className="text-body-sm">Sugar level</legend>{optionButtons(["Normal sugar", "Less sugar", "No sugar"], sugar, setSugar)}</fieldset>
            <fieldset><legend className="text-body-sm">Milk</legend>{optionButtons(["Fresh milk", "Oat milk"], milk, setMilk)}</fieldset>
            <label className="block text-body-sm">Notes<textarea value={note} onChange={(event) => setNote(event.target.value)} className="field-control mt-xs min-h-16 resize-y bg-background" placeholder="Optional barista note (e.g., light ice)..." /></label>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-md border-t border-rule pt-md">
            <QuantityControl quantity={quantity} onChange={(next) => setQuantity(Math.max(1, next))} />
            <ShopButton disabled={!product.available} onClick={(event) => {
              const image = Array.from(
                event.currentTarget
                  .closest("main")
                  ?.querySelectorAll<HTMLElement>("[data-product-image]") ?? [],
              ).find((element) => element.dataset.productImage === product.slug);
              const rect = image?.getBoundingClientRect();
              if (rect) animateCartAdd(product.image, rect);
              addToCart(product.slug, quantity, options, price);
              router.push("/shop/cart");
            }}>
              Add to cart <span className="font-mono text-mono-sm">{formatRupiah(price * quantity)}</span>
            </ShopButton>
          </div>
        </section>
      </div>
    </main>
  );
}

export function ShopCartScreen() {
  const { cart, products, setCartQuantity } = useShopStore();
  const [orderType, setOrderType] = useState("Pick up");
  const [payment, setPayment] = useState("QRIS");
  const [phone, setPhone] = useState("");
  const [notice, setNotice] = useState("");
  const lines = cart.flatMap((line) => {
    const product = products.find((item) => item.slug === line.slug);
    return product ? [{ ...line, product, unitPrice: line.unitPrice ?? product.price }] : [];
  });
  const total = lines.reduce((sum, line) => sum + line.unitPrice * line.quantity, 0);

  function submitOrder(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!/^\+?\d{10,13}$/.test(phone.replace(/[\s-]/g, ""))) {
      setNotice("Enter a valid 10-13 digit phone number so we can call your order at the counter.");
      return;
    }
    setNotice("Checkout belum terhubung ke layanan pesanan. Pesanan tidak dikirim atau disimpan.");
  }

  if (lines.length === 0) {
    return <main className="px-md py-2xl sm:px-lg"><EmptyState title="Your cart is empty" detail="Choose a drink or something fresh from the cafe menu." href="/shop/menu" action="Browse menu" /></main>;
  }

  return (
    <main className="px-md py-lg sm:px-lg">
      <div className="mb-md flex items-baseline justify-between"><h1 className="font-title text-page-title">Cart &amp; Checkout</h1><Link href="/shop/menu" className="text-label-md text-olive-strong">Add more items</Link></div>
      {notice ? <p role="alert" className="mb-md rounded-control border border-warning bg-warning-surface p-md text-body-sm text-warning">{notice}</p> : null}
      <form onSubmit={submitOrder} className="grid grid-cols-1 items-start gap-lg lg:grid-cols-[minmax(0,1.4fr)_308px]">
        <div className="min-w-0 space-y-md">
          <ShopSurface><h2 className="mb-md font-title text-section-title">Items</h2><div className="divide-y divide-rule">{lines.map((line) => <div key={`${line.slug}-${line.options ?? ""}`} className="grid grid-cols-[64px_minmax(0,1fr)] items-center gap-md py-sm first:pt-0 last:pb-0 sm:grid-cols-[64px_minmax(0,1fr)_200px]">
            <div className="relative size-16 shrink-0 overflow-hidden rounded-control bg-beige"><Image src={line.product.image} alt="" fill sizes="64px" className="object-cover" /></div>
            <div className="min-w-0"><h3 className="font-title text-body-md font-semibold">{line.product.name}</h3><p className="text-body-sm text-text-muted">{line.options || "Regular, Iced, Fresh milk"}</p><span className="font-mono text-mono-sm">{formatRupiah(line.unitPrice)} each</span></div>
            <div className="col-start-2 flex items-center justify-between gap-sm sm:col-start-3">
              <QuantityControl quantity={line.quantity} onChange={(quantity) => setCartQuantity(line.slug, line.options, quantity)} />
              <span className="text-right font-mono text-mono-sm">{formatRupiah(line.unitPrice * line.quantity)}</span>
            </div>
          </div>)}</div></ShopSurface>

          <ShopSurface><h2 className="mb-md font-title text-section-title">How would you like your order?</h2><div className="grid grid-cols-2 gap-sm">{["Pick up", "Dine in"].map((type) => <button key={type} type="button" onClick={() => setOrderType(type)} className={`rounded-control border px-md py-sm text-body-sm ${orderType === type ? "border-olive-strong bg-beige" : "border-rule bg-background"}`}>{type}</button>)}</div><label className="mt-md block text-body-sm">{orderType === "Pick up" ? "Pickup time" : "Table"}<select className="field-control mt-xs bg-background"><option>{orderType === "Pick up" ? "Today, 09:15" : "Choose a table"}</option>{orderType === "Pick up" ? <option>Today, 09:30</option> : <option>Table 4</option>}</select></label></ShopSurface>

          <ShopSurface><h2 className="mb-md font-title text-section-title">Contact</h2><div className="grid gap-md sm:grid-cols-2"><label className="text-body-sm">Name<input className="field-control mt-xs bg-background" defaultValue="Alya Rahma" required /></label><label className="text-body-sm">Phone<input className="field-control mt-xs bg-background" value={phone} onChange={(event) => setPhone(event.target.value)} placeholder="e.g. 0812 3456 7890" inputMode="tel" required /></label></div></ShopSurface>

          <ShopSurface><h2 className="mb-md font-title text-section-title">Payment</h2><div className="grid gap-sm sm:grid-cols-2">{["QRIS", "Cash at counter"].map((method) => <label key={method} className={`flex cursor-pointer gap-sm rounded-panel border p-md ${payment === method ? "border-olive-strong bg-beige" : "border-rule bg-background"}`}><input type="radio" name="payment" checked={payment === method} onChange={() => setPayment(method)} /><span><span className="block text-body-sm font-semibold">{method}</span><span className="text-body-sm text-text-muted">{method === "QRIS" ? "Pay with any Indonesian e-wallet or banking app." : "Pay directly when you pick up or before seating."}</span></span></label>)}</div></ShopSurface>
        </div>

        <aside className="sticky top-[84px] hidden rounded-panel border border-rule bg-white p-lg lg:block"><h2 className="font-title text-section-title">Order summary</h2><div className="mt-md flex justify-between border-y border-rule py-md text-body-sm text-text-muted"><span>Subtotal ({lines.reduce((sum, line) => sum + line.quantity, 0)} items)</span><span className="font-mono text-mono-sm text-text">{formatRupiah(total)}</span></div><div className="flex justify-between py-md"><span className="text-body-sm">Total</span><strong className="font-mono text-mono-lg">{formatRupiah(total)}</strong></div><ShopButton type="submit" className="w-full">Place order</ShopButton><p className="mt-sm text-body-sm text-text-muted">Demo interface. Checkout is not connected to a cafe ordering service.</p></aside>
        <div className="fixed inset-x-0 bottom-[56px] z-20 flex items-center justify-between border-t border-rule bg-white px-md py-sm lg:hidden"><div><span className="block text-body-sm text-text-muted">Total ({lines.reduce((sum, line) => sum + line.quantity, 0)} items)</span><strong className="font-mono text-mono-lg">{formatRupiah(total)}</strong></div><ShopButton type="submit">Place order</ShopButton></div>
      </form>
    </main>
  );
}

export function ShopOrderStatusScreen({ orderId }: { orderId: string }) {
  const items = [
    { product: shopProducts[0], quantity: 1, options: "Regular, Iced, Normal sugar, Fresh milk" },
    { product: shopProducts[1], quantity: 1, options: "Regular, Hot, Fresh milk" },
  ];
  return (
    <main className="space-y-lg px-md py-lg sm:px-lg">
      <div className="flex flex-wrap items-center justify-between gap-sm"><div><Link href="/shop/orders" className="text-body-sm text-olive-strong">← Back to My Orders</Link><h1 className="mt-sm font-title text-page-title">Order <span className="font-mono">#MS-{orderId || "2026-0418"}</span></h1><p className="mt-xs text-body-sm text-text-muted">Placed Today, 08:52 · Pickup at 09:15 · Paid via QRIS</p></div><span className="rounded-control bg-olive-strong px-md py-sm text-label-md text-white">Preparing</span></div>
      <ShopSurface>
        <div className="flex flex-wrap items-start justify-between gap-md"><div><h2 className="font-title text-section-title">Order progress</h2><p className="mt-xs text-body-md text-text-muted">Our barista is preparing your drinks. Estimated ready at 09:15.</p></div><div className="flex gap-xs rounded-control border border-rule bg-background p-xs text-body-sm"><span className="px-sm py-xs text-text-muted">Received</span><strong className="rounded-control bg-beige px-sm py-xs font-normal">Preparing</strong><span className="px-sm py-xs text-text-muted">Ready</span><span className="px-sm py-xs text-text-muted">Completed</span></div></div>
        <div className="mt-lg grid gap-sm sm:grid-cols-2 xl:grid-cols-4">
          {[["✓", "1. Received", "Payment confirmed and sent to the bar.", "08:52"], ["▣", "2. Preparing", "Pulling espresso and steaming milk.", "Current"], ["♧", "3. Ready", "Please collect at the front pickup counter.", "Est. 09:15"], ["◎", "4. Completed", "Picked up by customer.", "--:--"]].map(([icon, title, detail, time], index) => <div key={title} className={`rounded-panel border p-md ${index === 1 ? "border-2 border-olive-strong bg-beige" : "border-rule bg-white"}`}><div className="flex items-center justify-between"><span className={`grid size-8 place-items-center rounded-control ${index < 1 ? "bg-olive text-white" : "border border-rule"}`}>{icon}</span><span className="font-mono text-mono-sm text-text-muted">{time}</span></div><h3 className="mt-sm text-body-sm font-semibold">{title}</h3><p className="mt-xs text-body-sm text-text-muted">{detail}</p></div>)}
        </div>
      </ShopSurface>
      <div className="grid gap-lg lg:grid-cols-[minmax(0,1.4fr)_minmax(280px,0.9fr)]">
        <ShopSurface><div className="mb-sm flex justify-between"><h2 className="font-title text-section-title">Items</h2><span className="font-mono text-mono-sm text-text-muted">2 items</span></div><div className="divide-y divide-rule">{items.map(({ product, quantity, options }) => <div key={product.slug} className="flex items-center gap-md py-sm"><div className="relative size-16 overflow-hidden rounded-control bg-beige"><Image src={product.image} alt="" fill sizes="64px" className="object-cover" /></div><div className="flex-1"><h3 className="font-title text-body-md font-semibold">{product.name}</h3><p className="text-body-sm text-text-muted">{options}</p><span className="font-mono text-mono-sm">Qty {quantity} × {formatRupiah(product.price)}</span></div><span className="font-mono text-mono-sm">{formatRupiah(product.price)}</span></div>)}</div><div className="flex justify-between border-t border-rule pt-md"><span>Total · QRIS Paid</span><strong className="font-mono text-mono-lg">Rp58.000</strong></div></ShopSurface>
        <ShopSurface><h2 className="font-title text-section-title">Pickup counter info</h2><div className="mt-md rounded-panel bg-beige p-md text-body-sm"><strong>Mono Space Bandung Counter</strong><p className="mt-xs">Front Bar – Pick-up Window</p><p>Jl. Cimanuk No. 14, Bandung</p></div><dl className="mt-md divide-y divide-rule text-body-sm"><div className="flex justify-between py-sm"><dt className="text-text-muted">Scheduled pickup</dt><dd className="font-mono">Today, 09:15</dd></div><div className="flex justify-between py-sm"><dt className="text-text-muted">Customer</dt><dd>Alya Rahma</dd></div><div className="flex justify-between py-sm"><dt className="text-text-muted">Phone</dt><dd>0812-3456-7890</dd></div></dl><p className="mt-sm text-body-sm text-text-muted">Preview order only. Live status updates are not connected.</p><ShopButton href="/shop/menu" className="mt-md w-full">Order more</ShopButton></ShopSurface>
      </div>
    </main>
  );
}

export function ShopOrdersScreen() {
  const { favorites, isReady, products } = useShopStore();
  const saved = products.filter((product) => favorites.includes(product.slug));
  return (
    <main className="space-y-xl px-md py-lg sm:px-lg">
      <div className="flex flex-wrap items-end justify-between gap-md"><div><h1 className="font-title text-page-title">My Orders &amp; Favorites</h1><p className="mt-xs text-body-md text-text-muted">Track your active order, reorder past drinks, or manage saved items.</p></div><span className="rounded-control border border-rule bg-white px-md py-sm text-body-sm">Sample order data</span></div>
      <section className="space-y-md"><div className="flex items-baseline justify-between"><h2 className="font-title text-section-title">My Orders</h2><span className="font-mono text-mono-sm text-text-muted">3 orders</span></div><div className="overflow-hidden rounded-panel border border-rule bg-white">
        <div className="flex flex-wrap items-center justify-between gap-md border-b border-rule bg-beige p-md"><div><p className="font-mono text-mono-md">#MS-2026-0418 <span className="ml-sm rounded-control bg-olive-strong px-sm py-xs font-sans text-label-md text-white">Preparing</span></p><p className="mt-sm text-body-sm">1 × Palm Sugar Latte, 1 × Cappuccino · Pickup at 09:15</p><p className="mt-xs font-mono text-mono-sm text-text-muted">Today, 08:52 · Rp58.000</p></div><ShopButton href="/shop/orders/2026-0418">Track order</ShopButton></div>
        {[["#MS-2026-0394", "Completed", "1 × Matcha Latte, 1 × Butter Croissant · Table 4", "21 Dec 2026, 14:20 · Rp57.000"], ["#MS-2026-0361", "Completed", "2 × Palm Sugar Latte · Pickup at counter", "18 Dec 2026, 09:05 · Rp56.000"]].map((order) => <div key={order[0]} className="flex flex-wrap items-center justify-between gap-md border-b border-rule p-md last:border-0"><div><p className="font-mono text-mono-md">{order[0]} <span className="ml-sm rounded-control border border-rule bg-background px-sm py-xs font-sans text-label-md text-text-muted">{order[1]}</span></p><p className="mt-sm text-body-sm">{order[2]}</p><p className="mt-xs font-mono text-mono-sm text-text-muted">{order[3]}</p></div><ShopButton variant="secondary" href="/shop/menu">Order again</ShopButton></div>)}
      </div></section>
      <section id="favorites" className="space-y-md"><div className="flex items-baseline justify-between"><h2 className="font-title text-section-title">Favorites</h2><span className="font-mono text-mono-sm text-text-muted">{saved.length} saved</span></div>
        {saved.length ? <div className="grid gap-md sm:grid-cols-2 xl:grid-cols-3">{saved.map((product) => <ProductCard key={product.slug} product={product} />)}</div> : isReady ? <EmptyState icon="heart" title="No saved items yet" detail="Tap the heart on a menu item to save it here." href="/shop/menu" action="Explore the menu" /> : <p className="text-body-sm text-text-muted">Loading saved items...</p>}
      </section>
    </main>
  );
}

export function ShopAccountScreen() {
  const [mode, setMode] = useState<"sign-in" | "create">("sign-in");
  const [notice, setNotice] = useState("");
  return (
    <main className="flex min-h-screen items-center justify-center px-md py-2xl">
      <section className="w-full max-w-[448px]">
        <div className="mb-md flex items-center justify-between"><div><h1 className="font-title text-section-title">Mono Space</h1><p className="text-body-sm text-text-muted">Cafe &amp; Roastery · Bandung</p></div><Link href="/shop" className="text-body-sm text-olive-strong">← Back to cafe</Link></div>
        <div className="rounded-panel border border-rule bg-white p-md sm:p-lg">
          <div className="mb-lg grid grid-cols-2 rounded-control border border-rule bg-background p-xs">{[["sign-in", "Sign in"], ["create", "Create account"]].map(([id, label]) => <button key={id} type="button" onClick={() => { setMode(id as "sign-in" | "create"); setNotice(""); }} className={`rounded-control py-sm text-body-sm ${mode === id ? "bg-beige" : "text-text-muted"}`}>{label}</button>)}</div>
          <h2 className="font-title text-page-title">{mode === "sign-in" ? "Welcome back" : "Create account"}</h2>
          <p className="mt-xs text-body-md text-text-muted">{mode === "sign-in" ? "Sign in to view your orders and saved drinks." : "Save your favorites and keep track of your orders."}</p>
          {notice ? <p role="alert" className="mt-md rounded-control border border-warning bg-warning-surface p-sm text-body-sm text-warning">{notice}</p> : null}
          <form onSubmit={(event) => { event.preventDefault(); setNotice("Customer accounts are not connected yet. No account was created or authenticated."); }} className="mt-md space-y-md">
            {mode === "create" ? <label className="block text-body-sm">Name<input className="field-control mt-xs bg-background" required /></label> : null}
            <label className="block text-body-sm">Email<input type="email" className="field-control mt-xs bg-background" required /></label>
            <label className="block text-body-sm">Password<input type="password" className="field-control mt-xs bg-background" required /></label>
            {mode === "sign-in" ? <label className="flex items-center gap-sm text-body-sm"><input type="checkbox" defaultChecked className="accent-olive-strong" />Keep me signed in on this device</label> : null}
            <ShopButton type="submit" className="w-full">{mode === "sign-in" ? "Sign in" : "Create account"}</ShopButton>
          </form>
          {mode === "sign-in" ? <div className="mt-md border-t border-rule pt-md"><ShopButton href="/shop/menu" variant="secondary" className="w-full">Continue as guest</ShopButton><p className="mt-sm text-center text-body-sm text-text-muted">Order for counter pickup or dine in without creating an account.</p></div> : null}
        </div>
      </section>
    </main>
  );
}

export function ShopChatScreen() {
  const { addToCart } = useShopStore();
  const [message, setMessage] = useState("");
  const [sent, setSent] = useState("");
  const recommendations = [shopProducts[4], shopProducts[3]];

  function sendMessage(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (message.trim()) {
      setSent(message.trim());
      setMessage("");
    }
  }

  return (
    <main className="flex min-h-[calc(100vh-72px)] flex-col px-md sm:px-lg">
      <div className="border-b border-rule py-sm"><h1 className="font-title text-section-title">Chat to order</h1><p className="text-body-sm text-text-muted">Menu &amp; live counter stock</p></div>
      <section className="flex flex-1 flex-col gap-md py-lg">
        {sent ? <><p className="ml-auto max-w-[80%] rounded-panel bg-beige px-md py-sm text-body-md">{sent}</p><div className="max-w-2xl border-l-2 border-rule pl-md text-body-sm text-text-muted"><p className="font-mono text-mono-sm">Menu lookup · stock lookup</p><p className="mt-sm text-text">Demo assistant: here are two menu suggestions. Chat ordering is not connected to an AI or live inventory service.</p></div></> : <div className="self-end rounded-panel bg-beige px-md py-sm text-body-md">Something cold, not too sweet, under Rp30.000</div>}
        <p className="text-body-md">{sent ? "Available options based on the sample menu:" : "Here are two cold options in stock under Rp30.000 that are light on sweetness:"}</p>
        <div className="grid gap-sm sm:max-w-2xl">{recommendations.map((product) => <div key={product.slug} className="flex items-center gap-md rounded-panel border border-rule bg-white p-sm"><div className="relative size-16 shrink-0 overflow-hidden rounded-control bg-beige"><Image src={product.image} alt="" fill sizes="64px" className="object-cover" /></div><div className="min-w-0 flex-1"><p className="font-title text-body-sm font-semibold">{product.name === "Oolong Brew" ? "Iced Oolong Brew" : "Iced Chocolate (Less sugar)"}</p><p className="text-body-sm text-text-muted">{product.shortDescription}</p><p className="font-mono text-mono-sm">{formatRupiah(product.price)}</p></div><ShopButton onClick={() => addToCart(product.slug)} className="min-h-10 px-sm">Add</ShopButton></div>)}</div>
      </section>
      <div className="sticky bottom-[56px] border-t border-rule bg-background py-sm">
        <div className="mb-sm flex gap-xs overflow-x-auto">{["Cold, under Rp30.000", "2 lattes & croissant", "Request refund"].map((prompt) => <button key={prompt} type="button" onClick={() => setSent(prompt)} className="shrink-0 rounded-control border border-rule bg-white px-sm py-sm text-body-sm">{prompt}</button>)}</div>
        <form onSubmit={sendMessage} className="flex gap-sm"><input value={message} onChange={(event) => setMessage(event.target.value)} className="field-control min-h-11" placeholder="Ask for a drink or place an order..." /><ShopButton type="submit">Send</ShopButton></form>
      </div>
    </main>
  );
}

function EmptyState({
  icon = "bag",
  title,
  detail,
  href,
  action,
}: {
  icon?: ShopIconName;
  title: string;
  detail: string;
  href: string;
  action: string;
}) {
  return <div className="mx-auto w-full max-w-[448px] rounded-panel border border-rule bg-white px-lg py-2xl text-center"><span className="mx-auto grid size-14 place-items-center rounded-full bg-beige"><ShopIcon name={icon} className={`size-7 ${icon === "heart" ? "text-critical" : "text-text-muted"}`} /></span><h2 className="mt-md font-title text-section-title">{title}</h2><p className="mt-xs text-body-sm text-text-muted">{detail}</p><ShopButton href={href} className="mt-md">{action}</ShopButton></div>;
}

