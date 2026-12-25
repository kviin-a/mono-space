"use client";

import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, type FormEvent } from "react";
import {
  AdminLanguageSelect,
  AdminTranslatedContent,
  translateAdminText,
  useAdminLanguage,
} from "@/components/admin-language";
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
} from "@/lib/shop-data";

const categories = ["All", "Coffee", "Non-coffee", "Tea", "Pastry", "Light meals"];

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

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
    <AdminTranslatedContent>
    <main className="flex flex-col gap-xl px-md py-lg sm:px-lg xl:px-xl">
      <section
        aria-label="Featured drink"
        className="grid grid-cols-1 overflow-hidden rounded-panel border border-rule bg-white lg:grid-cols-2"
      >
        <div className="flex flex-col items-start justify-center gap-md p-lg sm:p-xl">
          <span className="text-label-md text-olive-strong">Mono Space Cafe</span>
          <h1 className="font-title text-page-title text-text">
            Discover your next cafe favorite
          </h1>
          <p className="w-full max-w-[448px] text-body-md text-text-muted">
            Browse the Mono Space Cafe menu and find your next favorite.
          </p>
          <ShopButton href="/shop/menu">Browse menu</ShopButton>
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
    </AdminTranslatedContent>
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
    <AdminTranslatedContent>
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
    </AdminTranslatedContent>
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
      return <AdminTranslatedContent><main className="px-md py-2xl"><p className="text-body-md text-text-muted">Loading menu item...</p></main></AdminTranslatedContent>;
    }
    return <AdminTranslatedContent><main className="px-md py-2xl"><EmptyState title="Menu item not found" detail="This item may no longer be on the menu." href="/shop/menu" action="Browse menu" /></main></AdminTranslatedContent>;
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
    <AdminTranslatedContent>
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
    </AdminTranslatedContent>
  );
}

export function ShopCartScreen() {
  const { cart, products, setCartQuantity, clearCart } = useShopStore();
  const lines = cart.flatMap((line) => {
    const product = products.find((item) => item.slug === line.slug);
    return product ? [{ ...line, product, unitPrice: line.unitPrice ?? product.price }] : [];
  });
  const total = lines.reduce((sum, line) => sum + line.unitPrice * line.quantity, 0);

  if (lines.length === 0) {
    return <AdminTranslatedContent><main className="px-md py-2xl sm:px-lg"><EmptyState title="Your cart is empty" detail="Choose a drink or something fresh from the cafe menu." href="/shop/menu" action="Browse menu" /></main></AdminTranslatedContent>;
  }

  return (
    <AdminTranslatedContent>
    <main className="px-md py-lg sm:px-lg">
      <div className="mb-md flex items-baseline justify-between">
        <h1 className="font-title text-page-title">Your cart</h1>
        <Link href="/shop/menu" className="text-label-md text-olive-strong">Add more items</Link>
      </div>
      <div className="grid grid-cols-1 items-start gap-lg lg:grid-cols-[minmax(0,1.4fr)_308px]">
        <section className="min-w-0 space-y-md">
          <ShopSurface>
            <div className="mb-md flex items-center justify-between gap-sm">
              <h2 className="font-title text-section-title">Items</h2>
              <button type="button" onClick={clearCart} className="text-body-sm text-olive-strong hover:underline">Clear cart</button>
            </div>
            <div className="divide-y divide-rule">
              {lines.map((line) => (
                <div key={`${line.slug}-${line.options ?? ""}`} className="grid grid-cols-[64px_minmax(0,1fr)] items-center gap-md py-sm first:pt-0 last:pb-0 sm:grid-cols-[64px_minmax(0,1fr)_200px]">
                  <div className="relative size-16 shrink-0 overflow-hidden rounded-control bg-beige">
                    <Image src={line.product.image} alt="" fill sizes="64px" className="object-cover" />
                  </div>
                  <div className="min-w-0">
                    <h3 className="font-title text-body-md font-semibold">{line.product.name}</h3>
                    <p className="text-body-sm text-text-muted">{line.options || "Regular, Iced, Fresh milk"}</p>
                    <span className="font-mono text-mono-sm">{formatRupiah(line.unitPrice)} each</span>
                  </div>
                  <div className="col-start-2 flex items-center justify-between gap-sm sm:col-start-3">
                    <QuantityControl quantity={line.quantity} onChange={(quantity) => setCartQuantity(line.slug, line.options, quantity)} />
                    <span className="text-right font-mono text-mono-sm">{formatRupiah(line.unitPrice * line.quantity)}</span>
                  </div>
                </div>
              ))}
            </div>
          </ShopSurface>
          <p role="status" className="rounded-control border border-rule bg-white p-md text-body-sm text-text-muted">
            Online ordering is not available yet. Items in this cart are saved only in this browser; no order will be placed.
          </p>
        </section>
        <aside className="rounded-panel border border-rule bg-white p-lg lg:sticky lg:top-[84px]">
          <h2 className="font-title text-section-title">Order summary</h2>
          <div className="mt-md flex justify-between border-y border-rule py-md text-body-sm text-text-muted">
            <span>Subtotal ({lines.reduce((sum, line) => sum + line.quantity, 0)} items)</span>
            <span className="font-mono text-mono-sm text-text">{formatRupiah(total)}</span>
          </div>
          <div className="flex justify-between py-md">
            <span className="text-body-sm">Total</span>
            <strong className="font-mono text-mono-lg">{formatRupiah(total)}</strong>
          </div>
          <ShopButton disabled className="w-full">Online ordering unavailable</ShopButton>
        </aside>
      </div>
    </main>
    </AdminTranslatedContent>
  );
}

export function ShopOrderStatusScreen() {
  return (
    <AdminTranslatedContent>
      <main className="px-md py-2xl sm:px-lg">
        <EmptyState
          title="Order status unavailable"
          detail="Online ordering is not available yet, so there are no order records to track."
          href="/shop/menu"
          action="Browse menu"
        />
      </main>
    </AdminTranslatedContent>
  );
}

export function ShopOrdersScreen() {
  const { favorites, isReady, products } = useShopStore();
  const saved = products.filter((product) => favorites.includes(product.slug));
  return (
    <AdminTranslatedContent>
    <main className="space-y-xl px-md py-lg sm:px-lg">
      <div>
        <h1 className="font-title text-page-title">My Orders &amp; Favorites</h1>
        <p className="mt-xs text-body-md text-text-muted">Saved drinks appear below. Order history is not available yet.</p>
      </div>
      <section className="space-y-md">
        <h2 className="font-title text-section-title">My Orders</h2>
        <p className="rounded-panel border border-rule bg-white p-md text-body-sm text-text-muted">
          Online ordering is not connected, so there are no orders to display.
        </p>
      </section>
      <section id="favorites" className="space-y-md"><div className="flex items-baseline justify-between"><h2 className="font-title text-section-title">Favorites</h2><span className="font-mono text-mono-sm text-text-muted">{saved.length} saved</span></div>
        {saved.length ? <div className="grid gap-md sm:grid-cols-2 xl:grid-cols-3">{saved.map((product) => <ProductCard key={product.slug} product={product} />)}</div> : isReady ? <EmptyState icon="heart" title="No saved items yet" detail="Tap the heart on a menu item to save it here." href="/shop/menu" action="Explore the menu" /> : <p className="text-body-sm text-text-muted">Loading saved items...</p>}
      </section>
    </main>
    </AdminTranslatedContent>
  );
}

export function ShopAccountScreen() {
  return (
    <AdminTranslatedContent>
    <main className="flex min-h-screen items-center justify-center px-md py-2xl">
      <section className="w-full max-w-[448px]">
        <div className="mb-md flex items-center justify-between"><div><h1 className="font-title text-section-title">Mono Space</h1><p className="text-body-sm text-text-muted">Cafe &amp; Roastery · Bandung</p></div><div className="flex items-center gap-sm"><AdminLanguageSelect /><Link href="/shop" className="text-body-sm text-olive-strong">← Back to cafe</Link></div></div>
        <div className="rounded-panel border border-rule bg-white p-md sm:p-lg">
          <h2 className="font-title text-page-title">Customer accounts are unavailable</h2>
          <p className="mt-xs text-body-md text-text-muted">
            Account sign-in and order history are not connected yet. You can still browse the menu and save favorites in this browser.
          </p>
          <ShopButton href="/shop/menu" className="mt-md w-full">Browse menu</ShopButton>
        </div>
      </section>
    </main>
    </AdminTranslatedContent>
  );
}

export function ShopChatScreen() {
  const { locale } = useAdminLanguage();
  const [messages, setMessages] = useState<
    { role: "user" | "assistant"; content: string }[]
  >([]);
  const [draft, setDraft] = useState("");
  const [isSending, setIsSending] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const shouldFocusInputRef = useRef(false);
  const abortControllerRef = useRef<AbortController | null>(null);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
    if (messages.length === 0 && shouldFocusInputRef.current) {
      inputRef.current?.focus();
      shouldFocusInputRef.current = false;
    }
  }, [messages, isSending]);

  useEffect(
    () => () => {
      abortControllerRef.current?.abort();
    },
    [],
  );

  async function sendMessage(content: string) {
    const trimmedContent = content.trim();
    if (!trimmedContent || isSending) return;

    const conversation = [...messages, { role: "user" as const, content: trimmedContent }];
    const controller = new AbortController();
    let assistantReply = "";
    abortControllerRef.current = controller;
    setMessages(conversation);
    setDraft("");
    setErrorMessage(null);
    setStatusMessage(null);
    setIsSending(true);

    try {
      const requestMessages = conversation.slice(-12);
      while (
        requestMessages.length > 1 &&
        requestMessages.reduce((length, message) => length + message.content.length, 0) >
          8000
      ) {
        requestMessages.shift();
      }
      const response = await fetch("/api/shop/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ locale, messages: requestMessages }),
        signal: controller.signal,
      });

      if (!response.ok) {
        let payload: unknown;
        try {
          payload = await response.json();
        } catch {
          throw new Error(
            translateAdminText(
              "The AI assistant could not answer. Try again.",
              locale,
            ),
          );
        }
        const apiMessage =
          isRecord(payload) &&
          isRecord(payload.error) &&
          typeof payload.error.message === "string"
            ? payload.error.message
            : null;
        throw new Error(
          apiMessage ??
            translateAdminText("The AI assistant could not answer. Try again.", locale),
        );
      }

      if (!response.body) {
        throw new Error(
          translateAdminText("Could not read the AI response. Try again.", locale),
        );
      }

      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      try {
        while (true) {
          const { done, value } = await reader.read();
          if (done) break;

          assistantReply += decoder.decode(value, { stream: true });
          if (assistantReply) {
            setMessages([
              ...conversation,
              { role: "assistant", content: assistantReply },
            ]);
          }
        }
        assistantReply += decoder.decode();
      } finally {
        reader.releaseLock();
      }

      const finalReply = assistantReply.trim();
      if (!finalReply) {
        throw new Error(
          translateAdminText("The AI assistant could not answer. Try again.", locale),
        );
      }
      setMessages([...conversation, { role: "assistant", content: finalReply }]);
    } catch (error) {
      if (error instanceof Error && error.name === "AbortError") {
        setMessages(
          assistantReply.trim()
            ? [
                ...conversation,
                { role: "assistant", content: assistantReply.trim() },
              ]
            : conversation,
        );
        setStatusMessage(
          translateAdminText("Response stopped. You can try again.", locale),
        );
        return;
      }

      setMessages(messages);
      setDraft(trimmedContent);
      setErrorMessage(
        error instanceof Error
          ? error.message
          : translateAdminText("The AI assistant could not answer. Try again.", locale),
      );
    } finally {
      if (abortControllerRef.current === controller) {
        abortControllerRef.current = null;
      }
      setIsSending(false);
    }
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    void sendMessage(draft);
  }

  function startNewChat() {
    if (isSending) return;
    shouldFocusInputRef.current = true;
    setMessages([]);
    setDraft("");
    setErrorMessage(null);
    setStatusMessage(null);
  }

  function renderComposer() {
    return (
      <form
        onSubmit={handleSubmit}
        className="flex w-full min-w-0 items-center gap-sm rounded-xl border border-rule bg-white p-1.5 pl-md shadow-sm transition-colors focus-within:border-olive-strong focus-within:ring-1 focus-within:ring-olive-strong"
      >
        <label className="sr-only" htmlFor="shop-chat-message">
          {translateAdminText("Ask anything you need", locale)}
        </label>
        <input
          ref={inputRef}
          id="shop-chat-message"
          type="text"
          value={draft}
          onChange={(event) => setDraft(event.target.value)}
          maxLength={2000}
          disabled={isSending}
          placeholder={translateAdminText("Ask anything you need", locale)}
          className="h-10 min-w-0 flex-1 border-0 bg-transparent p-0 text-body-md text-text placeholder:text-text-muted focus:outline-none focus:ring-0 disabled:opacity-60"
        />
        <button
          type={isSending ? "button" : "submit"}
          onClick={
            isSending ? () => abortControllerRef.current?.abort() : undefined
          }
          disabled={!isSending && !draft.trim()}
          className={`inline-flex h-10 shrink-0 items-center gap-xs rounded-dialog px-md text-label-md text-white transition-opacity hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-olive-strong disabled:cursor-not-allowed disabled:opacity-50 ${
            isSending ? "bg-critical" : "bg-olive-strong"
          }`}
        >
          <span>
            {translateAdminText(
              isSending ? "Stop generating" : "Send",
              locale,
            )}
          </span>
          {isSending ? (
            <span aria-hidden="true" className="size-2.5 rounded-sm bg-white" />
          ) : (
            <ShopIcon name="arrow" className="size-4 rotate-90" />
          )}
        </button>
      </form>
    );
  }

  const suggestedPrompts = [
    "Cold drink, not too sweet",
    "Recommend a non-coffee drink",
    "Something creamy and sweet",
    "Something under Rp30.000",
  ];

  return (
    <AdminTranslatedContent>
      <main className="flex h-[calc(100dvh-250px)] min-h-[360px] flex-col bg-background sm:h-[calc(100dvh-194px)] sm:min-h-0 lg:h-[calc(100dvh-72px)]">
        <header className="flex shrink-0 items-center justify-between gap-md border-b border-rule px-md py-md sm:px-xl">
          <div>
            <h1 className="font-title text-section-title text-text">
              {translateAdminText("Ask AI about our menu", locale)}
            </h1>
            <p className="mt-xs text-body-sm text-text-muted">
              {translateAdminText("Menu recommendations from our catalog", locale)}
            </p>
          </div>
          <ShopButton
            variant="secondary"
            disabled={isSending}
            onClick={startNewChat}
            className="shrink-0"
          >
            <ShopIcon name="plus" className="size-4" />
            {translateAdminText("New chat", locale)}
          </ShopButton>
        </header>

        <div className="mx-auto flex min-h-0 w-full max-w-[720px] flex-1 flex-col">
          <div
            role="log"
            aria-label={translateAdminText("Chat messages", locale)}
            aria-live="polite"
            className="flex min-h-0 flex-1 flex-col gap-md overflow-y-auto px-md py-lg sm:px-lg"
          >
            {messages.length === 0 ? (
              <div className="flex flex-1 flex-col items-center justify-center gap-lg py-xl text-center">
                <div className="flex max-w-[520px] flex-col items-center gap-sm">
                  <span className="mb-xs flex size-14 items-center justify-center rounded-panel border border-rule bg-white text-olive-strong shadow-sm">
                    <ShopIcon name="chat" className="size-7" />
                  </span>
                  <h2 className="font-title text-page-title tracking-tight text-text">
                    {translateAdminText("How can I help you today?", locale)}
                  </h2>
                  <p className="w-full text-body-md text-text-muted">
                    {translateAdminText(
                      "Tell me what you're looking for, and I'll suggest something from the menu.",
                      locale,
                    )}
                  </p>
                </div>

                <div className="flex w-full min-w-0 max-w-[600px] flex-col items-center gap-md">
                  {renderComposer()}

                  {errorMessage && (
                    <p role="alert" className="w-full text-left text-body-sm text-critical">
                      {errorMessage}
                    </p>
                  )}

                  <div className="flex w-full min-w-0 flex-wrap items-center justify-center gap-xs">
                    {suggestedPrompts.map((prompt) => (
                      <button
                        key={prompt}
                        type="button"
                        disabled={isSending}
                        onClick={() =>
                          void sendMessage(translateAdminText(prompt, locale))
                        }
                        className="inline-flex items-center rounded-dialog border border-rule bg-white px-sm py-xs text-body-sm text-text transition-colors hover:bg-beige disabled:cursor-not-allowed disabled:opacity-50"
                      >
                        {translateAdminText(prompt, locale)}
                      </button>
                    ))}
                  </div>
                  <p className="w-full text-center text-body-sm text-text-muted">
                    {translateAdminText(
                      "AI uses the menu catalog only. It cannot check live stock or place orders.",
                      locale,
                    )}
                  </p>
                </div>
              </div>
            ) : (
              <>
                {messages.map((message, index) => (
                  <div
                    key={`${message.role}-${index}`}
                    className={`flex ${
                      message.role === "user" ? "justify-end" : "justify-start"
                    }`}
                  >
                    <div
                      className={`max-w-[85%] rounded-xl px-md py-sm ${
                        message.role === "user"
                          ? "bg-beige text-text"
                          : "border border-rule bg-white text-text"
                      }`}
                    >
                      <p className="mb-1 text-body-sm font-semibold text-text-muted">
                        {translateAdminText(
                          message.role === "user" ? "You" : "Mono Space AI",
                          locale,
                        )}
                      </p>
                      <p className="whitespace-pre-wrap text-body-md">
                        {message.content}
                      </p>
                    </div>
                  </div>
                ))}
                {isSending && messages[messages.length - 1]?.role === "user" && (
                  <div className="flex justify-start">
                    <div
                      role="status"
                      className="inline-flex items-center gap-sm rounded-xl border border-rule bg-white px-md py-sm text-body-sm text-text-muted"
                    >
                      <span
                        aria-hidden="true"
                        className="size-2 animate-pulse rounded-full bg-olive-strong"
                      />
                      {translateAdminText("AI is replying...", locale)}
                    </div>
                  </div>
                )}
                {statusMessage && (
                  <p role="status" className="text-body-sm text-text-muted">
                    {statusMessage}
                  </p>
                )}
                {errorMessage && (
                  <p role="alert" className="text-body-sm text-critical">
                    {errorMessage}
                  </p>
                )}
                <div ref={messagesEndRef} />
              </>
            )}
          </div>

          {messages.length > 0 && (
            <div className="shrink-0 border-t border-rule bg-background px-md py-md sm:px-lg">
              <div className="mb-sm flex flex-wrap gap-xs">
                {suggestedPrompts.slice(0, 3).map((prompt) => (
                  <button
                    key={prompt}
                    type="button"
                    disabled={isSending}
                    onClick={() =>
                      void sendMessage(translateAdminText(prompt, locale))
                    }
                    className="rounded-dialog border border-rule bg-white px-sm py-xs text-body-sm text-text transition-colors hover:bg-beige disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    {translateAdminText(prompt, locale)}
                  </button>
                ))}
              </div>
              {renderComposer()}
              <p className="mt-sm text-body-sm text-text-muted">
                {translateAdminText(
                  "AI uses the menu catalog only. It cannot check live stock or place orders.",
                  locale,
                )}
              </p>
            </div>
          )}
        </div>
      </main>
    </AdminTranslatedContent>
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
  return (
    <AdminTranslatedContent>
      <div className="mx-auto w-full max-w-[448px] rounded-panel border border-rule bg-white px-lg py-2xl text-center"><span className="mx-auto grid size-14 place-items-center rounded-full bg-beige"><ShopIcon name={icon} className={`size-7 ${icon === "heart" ? "text-critical" : "text-text-muted"}`} /></span><h2 className="mt-md font-title text-section-title">{title}</h2><p className="mt-xs text-body-sm text-text-muted">{detail}</p><ShopButton href={href} className="mt-md">{action}</ShopButton></div>
    </AdminTranslatedContent>
  );
}

