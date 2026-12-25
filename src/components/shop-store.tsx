"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import Image from "next/image";
import {
  localMenuCatalogStorageKey,
  readLocalMenuCatalog,
} from "@/lib/local-menu-catalog";
import { shopProducts, type ShopProduct } from "@/lib/shop-data";

type CartLine = {
  slug: string;
  quantity: number;
  options?: string;
  unitPrice?: number;
};

type CartAnimation = {
  id: number;
  image: string;
  source: { x: number; y: number; width: number; height: number };
};

type ShopStoreValue = {
  cart: CartLine[];
  favorites: string[];
  products: ShopProduct[];
  isReady: boolean;
  searchQuery: string;
  setSearchQuery: (query: string) => void;
  animateCartAdd: (
    image: string,
    source: Pick<DOMRect, "x" | "y" | "width" | "height">,
  ) => void;
  addToCart: (
    slug: string,
    quantity?: number,
    options?: string,
    unitPrice?: number,
  ) => void;
  setCartQuantity: (slug: string, options: string | undefined, quantity: number) => void;
  toggleFavorite: (slug: string) => void;
  clearCart: () => void;
};

const ShopStore = createContext<ShopStoreValue | null>(null);

export function ShopStoreProvider({ children }: { children: ReactNode }) {
  const [cart, setCart] = useState<CartLine[]>([]);
  const [favorites, setFavorites] = useState<string[]>([]);
  const [customProducts, setCustomProducts] = useState<ShopProduct[]>([]);
  const [isReady, setIsReady] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [cartAnimation, setCartAnimation] = useState<CartAnimation | null>(null);
  const animationId = useRef(0);

  useEffect(() => {
    try {
      const savedCart = window.localStorage.getItem("mono-space-shop-cart");
      const savedFavorites = window.localStorage.getItem(
        "mono-space-shop-favorites",
      );
      const savedProducts = readLocalMenuCatalog();
      // Restoring browser-only state after hydration avoids server/client markup mismatches.
      // eslint-disable-next-line react-hooks/set-state-in-effect
      if (savedCart) setCart(JSON.parse(savedCart) as CartLine[]);
      if (savedFavorites) setFavorites(JSON.parse(savedFavorites) as string[]);
      setCustomProducts(savedProducts);
    } catch (error) {
      console.error("Could not restore customer shopping data:", error);
    } finally {
      setIsReady(true);
    }
  }, []);

  useEffect(() => {
    function handleStorage(event: StorageEvent) {
      if (event.key !== localMenuCatalogStorageKey) return;
      try {
        setCustomProducts(readLocalMenuCatalog());
      } catch (error) {
        console.error("Could not refresh customer menu catalog:", error);
      }
    }

    window.addEventListener("storage", handleStorage);
    return () => window.removeEventListener("storage", handleStorage);
  }, []);

  useEffect(() => {
    if (isReady) {
      window.localStorage.setItem("mono-space-shop-cart", JSON.stringify(cart));
    }
  }, [cart, isReady]);

  useEffect(() => {
    if (isReady) {
      window.localStorage.setItem(
        "mono-space-shop-favorites",
        JSON.stringify(favorites),
      );
    }
  }, [favorites, isReady]);

  const addToCart = useCallback(
    (slug: string, quantity = 1, options = "", unitPrice?: number) => {
      setCart((current) => {
        const match = current.find(
          (line) => line.slug === slug && line.options === options,
        );
        if (match) {
          return current.map((line) =>
            line === match
              ? {
                  ...line,
                  quantity: line.quantity + quantity,
                  unitPrice: unitPrice ?? line.unitPrice,
                }
              : line,
          );
        }
        return [...current, { slug, quantity, options, unitPrice }];
      });
    },
    [],
  );

  const setCartQuantity = useCallback(
    (slug: string, options: string | undefined, quantity: number) => {
      setCart((current) =>
        quantity <= 0
          ? current.filter((line) => line.slug !== slug || line.options !== options)
          : current.map((line) =>
              line.slug === slug && line.options === options
                ? { ...line, quantity }
                : line,
            ),
      );
    },
    [],
  );

  const toggleFavorite = useCallback((slug: string) => {
    setFavorites((current) =>
      current.includes(slug)
        ? current.filter((saved) => saved !== slug)
        : [...current, slug],
    );
  }, []);

  const clearCart = useCallback(() => setCart([]), []);
  const animateCartAdd = useCallback(
    (image: string, source: Pick<DOMRect, "x" | "y" | "width" | "height">) => {
      animationId.current += 1;
      setCartAnimation({
        id: animationId.current,
        image,
        source: {
          x: source.x,
          y: source.y,
          width: source.width,
          height: source.height,
        },
      });
    },
    [],
  );
  const finishCartAnimation = useCallback(() => {
    setCartAnimation(null);
  }, []);
  const value = useMemo(
    () => ({
      cart,
      favorites,
      products: [...shopProducts, ...customProducts],
      isReady,
      searchQuery,
      setSearchQuery,
      animateCartAdd,
      addToCart,
      setCartQuantity,
      toggleFavorite,
      clearCart,
    }),
    [
      cart,
      favorites,
      customProducts,
      isReady,
      searchQuery,
      animateCartAdd,
      addToCart,
      setCartQuantity,
      toggleFavorite,
      clearCart,
    ],
  );

  return (
    <ShopStore.Provider value={value}>
      {children}
      <CartFlyAnimation
        animation={cartAnimation}
        onFinish={finishCartAnimation}
      />
    </ShopStore.Provider>
  );
}

function CartFlyAnimation({
  animation,
  onFinish,
}: {
  animation: CartAnimation | null;
  onFinish: () => void;
}) {
  const imageRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!animation || !imageRef.current) return;
    const target = document.querySelector<HTMLElement>("[data-cart-target]");
    if (!target) {
      onFinish();
      return;
    }

    const targetRect = target.getBoundingClientRect();
    const sourceCenterX = animation.source.x + animation.source.width / 2;
    const sourceCenterY = animation.source.y + animation.source.height / 2;
    const targetCenterX = targetRect.x + targetRect.width / 2;
    const targetCenterY = targetRect.y + targetRect.height / 2;

    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      onFinish();
      return;
    }

    const travel = imageRef.current.animate(
      [
        { transform: "translate(0, 0) scale(1)", opacity: 1 },
        {
          transform: `translate(${targetCenterX - sourceCenterX}px, ${targetCenterY - sourceCenterY}px) scale(0.16)`,
          opacity: 0.3,
        },
      ],
      {
        duration: 620,
        easing: "cubic-bezier(0.22, 0.75, 0.25, 1)",
        fill: "forwards",
      },
    );
    const pulse = target.animate(
      [
        { transform: "scale(1)" },
        { transform: "scale(1.18)" },
        { transform: "scale(1)" },
      ],
      { duration: 360, easing: "ease-out" },
    );
    travel.onfinish = onFinish;

    return () => {
      travel.cancel();
      pulse.cancel();
    };
  }, [animation, onFinish]);

  if (!animation) return null;

  return (
    <div
      key={animation.id}
      ref={imageRef}
      aria-hidden="true"
      className="pointer-events-none fixed z-[100] overflow-hidden rounded-control border border-white/80 shadow-lg"
      style={{
        left: animation.source.x,
        top: animation.source.y,
        width: animation.source.width,
        height: animation.source.height,
        transformOrigin: "center",
      }}
    >
      <Image
        src={animation.image}
        alt=""
        fill
        sizes="160px"
        className="object-cover"
      />
    </div>
  );
}

export function useShopStore() {
  const value = useContext(ShopStore);
  if (!value) {
    throw new Error("useShopStore must be used within ShopStoreProvider");
  }
  return value;
}
