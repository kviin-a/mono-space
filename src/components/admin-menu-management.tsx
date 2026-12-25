"use client";

import Image from "next/image";
import {
  useCallback,
  useEffect,
  useMemo,
  useState,
  type ChangeEvent,
  type FormEvent,
} from "react";
import {
  translateAdminText,
  useAdminLanguage,
} from "@/components/admin-language";
import {
  readLocalMenuCatalog,
  writeLocalMenuCatalog,
} from "@/lib/local-menu-catalog";
import {
  formatRupiah,
  shopCategories,
  shopProducts,
  type ShopProduct,
} from "@/lib/shop-data";

const categories = shopCategories.map((category) => category.name);
const maxImageBytes = 8 * 1024 * 1024;
const maxStoredImageBytes = 650 * 1024;

function slugify(value: string) {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("Image could not be read."));
    reader.onload = () => {
      if (typeof reader.result !== "string") {
        reject(new Error("Image format could not be processed."));
        return;
      }
      resolve(reader.result);
    };
    reader.readAsDataURL(blob);
  });
}

async function prepareImage(file: File) {
  if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
    throw new Error("Choose a JPG, PNG, or WebP image.");
  }
  if (file.size > maxImageBytes) {
    throw new Error("Image size must be 8 MB or less.");
  }

  const objectUrl = URL.createObjectURL(file);
  try {
    const image = new window.Image();
    image.src = objectUrl;
    await image.decode();

    const scale = Math.min(1, 1000 / Math.max(image.naturalWidth, image.naturalHeight));
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(image.naturalWidth * scale));
    canvas.height = Math.max(1, Math.round(image.naturalHeight * scale));
    const context = canvas.getContext("2d");
    if (!context) throw new Error("This browser cannot process the image.");
    context.drawImage(image, 0, 0, canvas.width, canvas.height);

    const compressed = await new Promise<Blob>((resolve, reject) => {
      canvas.toBlob(
        (blob) => {
          if (blob) resolve(blob);
          else reject(new Error("Image could not be compressed."));
        },
        "image/webp",
        0.78,
      );
    });

    if (compressed.size > maxStoredImageBytes) {
      throw new Error("Image is still too large after compression.");
    }

    return await blobToDataUrl(compressed);
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

export function AdminMenuManagement() {
  const { locale } = useAdminLanguage();
  const translate = useCallback(
    (text: string) => translateAdminText(text, locale),
    [locale],
  );
  const [customItems, setCustomItems] = useState<ShopProduct[]>([]);
  const [isReady, setIsReady] = useState(false);
  const [name, setName] = useState("");
  const [category, setCategory] = useState(categories[0] ?? "Coffee");
  const [price, setPrice] = useState("");
  const [description, setDescription] = useState("");
  const [image, setImage] = useState("");
  const [imageName, setImageName] = useState("");
  const [featured, setFeatured] = useState(false);
  const [query, setQuery] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("");
  const [statusFilter, setStatusFilter] = useState("All");
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const [isProcessingImage, setIsProcessingImage] = useState(false);

  useEffect(() => {
    try {
      // Load browser-only records after hydration so the initial markup is stable.
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setCustomItems(readLocalMenuCatalog());
    } catch (loadError) {
      console.error("Could not load local menu catalog:", loadError);
      setError("The local menu catalog could not be read. Clear the corrupted browser data before adding items.");
    } finally {
      setIsReady(true);
    }
  }, []);

  const allItems = useMemo(
    () => [...shopProducts, ...customItems],
    [customItems],
  );
  const filteredItems = allItems.filter((product) => {
    const matchesQuery = `${product.name} ${product.description} ${product.category}`
      .toLocaleLowerCase()
      .includes(query.trim().toLocaleLowerCase());
    const matchesCategory = !categoryFilter || product.category === categoryFilter;
    const matchesStatus =
      statusFilter === "All" ||
      (statusFilter === "Available" && product.available) ||
      (statusFilter === "Unavailable" && !product.available);
    return matchesQuery && matchesCategory && matchesStatus;
  });

  async function handleImageChange(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) return;
    setError("");
    setNotice("");
    setIsProcessingImage(true);
    try {
      const dataUrl = await prepareImage(file);
      setImage(dataUrl);
      setImageName(file.name);
    } catch (imageError) {
      setImage("");
      setImageName("");
      setError(
        imageError instanceof Error
          ? imageError.message
          : "The image could not be processed.",
      );
    } finally {
      setIsProcessingImage(false);
      event.target.value = "";
    }
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setNotice("");

    const cleanName = name.trim();
    const cleanSlug = slugify(cleanName);
    const numericPrice = Number(price);
    if (!cleanSlug) {
      setError("Menu name must contain a letter or number.");
      return;
    }
    if (allItems.some((product) => product.slug === cleanSlug)) {
      setError("That menu name already exists. Choose a different name.");
      return;
    }
    if (!Number.isFinite(numericPrice) || numericPrice <= 0) {
      setError("Price must be greater than 0.");
      return;
    }
    if (!image) {
      setError("Add a menu image first.");
      return;
    }

    const cleanDescription = description.trim();
    const newItem: ShopProduct = {
      slug: cleanSlug,
      name: cleanName,
      description: cleanDescription || `${cleanName} dari Mono Space Cafe.`,
      shortDescription: cleanDescription || category,
      category,
      price: numericPrice,
      image,
      available: true,
      featured,
    };

    try {
      const nextItems = [...customItems, newItem];
      writeLocalMenuCatalog(nextItems);
      setCustomItems(nextItems);
      setName("");
      setPrice("");
      setDescription("");
      setImage("");
      setImageName("");
      setFeatured(false);
      setNotice("Menu saved in this browser. It will appear on the customer pages in this browser.");
    } catch (saveError) {
      console.error("Could not save local menu item:", saveError);
      setError("Menu could not be saved. Browser storage may be full.");
    }
  }

  function setItemAvailability(slug: string, available: boolean) {
    const nextItems = customItems.map((product) =>
      product.slug === slug ? { ...product, available } : product,
    );
    try {
      writeLocalMenuCatalog(nextItems);
      setCustomItems(nextItems);
      setNotice(
        available
          ? "Menu is available again."
          : "Menu marked unavailable. Existing cart items are preserved.",
      );
    } catch (saveError) {
      console.error("Could not update local menu item:", saveError);
      setError("Menu availability could not be updated.");
    }
  }

  return (
    <main className="space-y-lg px-md py-lg sm:px-xl">
      <section className="rounded-panel border border-rule bg-white p-md sm:p-lg">
        <div className="mb-md">
          <h2 className="font-title text-section-title">{translate("Add menu item")}</h2>
          <p className="mt-xs text-body-sm text-text-muted">
            {translate("Menu and images are saved in this browser only, and are not synced to the database or other customer browsers.")}
          </p>
        </div>

        <form onSubmit={handleSubmit} className="grid gap-md md:grid-cols-2">
          <label className="text-body-sm">
            {translate("Menu name")}
            <input
              required
              value={name}
              onChange={(event) => setName(event.target.value)}
              className="field-control mt-xs"
              maxLength={80}
              placeholder={translate("Example: Iced Vanilla Latte")}
            />
          </label>
          <label className="text-body-sm">
            {translate("Category")}
            <select
              value={category}
              onChange={(event) => setCategory(event.target.value)}
              className="field-control mt-xs"
            >
              {categories.map((item) => (
                <option key={item} value={item}>
                  {translate(item)}
                </option>
              ))}
            </select>
          </label>
          <label className="text-body-sm">
            {translate("Price (Rp)")}
            <input
              required
              type="number"
              min="1"
              step="1"
              value={price}
              onChange={(event) => setPrice(event.target.value)}
              className="field-control mt-xs"
              placeholder="28000"
            />
          </label>
          <label className="text-body-sm">
            {translate("Description")}
            <input
              value={description}
              onChange={(event) => setDescription(event.target.value)}
              className="field-control mt-xs"
              maxLength={180}
              placeholder={translate("Short menu description")}
            />
          </label>
          <label className="block text-body-sm md:col-span-2">
            {translate("Menu image")}
            <input
              required={!image}
              type="file"
              accept="image/jpeg,image/png,image/webp"
              onChange={handleImageChange}
              className="field-control mt-xs h-auto file:mr-sm file:rounded-control file:border-0 file:bg-beige file:px-sm file:py-xs"
            />
            <span className="mt-xs block text-body-sm text-text-muted">
              {imageName
                ? <>{imageName}<span> · {translate("image optimized for local browser storage")}</span></>
                : translate("JPG, PNG, or WebP · max 8 MB before compression")}
            </span>
          </label>
          {image ? (
            <div className="relative h-40 overflow-hidden rounded-control bg-beige md:col-span-2">
              <Image src={image} alt={translate("Menu preview")} fill unoptimized className="object-cover" />
            </div>
          ) : null}
          <label className="flex items-center gap-sm text-body-sm md:col-span-2">
            <input
              type="checkbox"
              checked={featured}
              onChange={(event) => setFeatured(event.target.checked)}
              className="accent-olive-strong"
            />
            {translate("Show this item as featured on the customer home page")}
          </label>
          {error ? (
            <p role="alert" className="text-body-sm text-critical md:col-span-2">
              {translate(error)}
            </p>
          ) : null}
          {notice ? (
            <p role="status" className="text-body-sm text-olive-strong md:col-span-2">
              {translate(notice)}
            </p>
          ) : null}
          <div className="flex justify-end md:col-span-2">
            <button
              type="submit"
              disabled={!isReady || isProcessingImage}
              className="inline-flex min-h-[38px] items-center justify-center rounded-control bg-olive-strong px-md py-sm text-label-md text-white transition-colors hover:bg-olive-strong/90 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {translate(isProcessingImage ? "Preparing image..." : "Save menu")}
            </button>
          </div>
        </form>
      </section>

      <section className="space-y-md">
        <div className="flex flex-wrap items-baseline justify-between gap-sm">
          <h2 className="font-title text-section-title">{translate("Customer menu catalog")}</h2>
          <span className="font-mono text-mono-sm text-text-muted">
            {allItems.length}<span> {translate("items ·")} </span>{customItems.length}<span> {translate("added locally")}</span>
          </span>
        </div>
        <div className="grid gap-sm sm:grid-cols-[minmax(0,1fr)_180px]">
          <input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            className="field-control"
            aria-label={translate("Search menu")}
            placeholder={`⌕  ${translate("Search menu...")}`}
          />
          <select
            value={categoryFilter}
            onChange={(event) => setCategoryFilter(event.target.value)}
            className="field-control"
            aria-label={translate("Category")}
          >
            <option value="">{translate("All categories")}</option>
            {categories.map((item) => (
              <option key={item} value={item}>
                {translate(item)}
              </option>
            ))}
          </select>
        </div>
        <div className="flex flex-wrap gap-xs">
          {[
            ["All", "All items"],
            ["Available", "Available"],
            ["Unavailable", "Unavailable"],
          ].map(([value, label]) => (
            <button
              key={value}
              type="button"
              aria-pressed={statusFilter === value}
              onClick={() => setStatusFilter(value)}
              className={`rounded-control border border-rule px-sm py-xs text-body-sm transition-colors ${statusFilter === value ? "bg-beige" : "bg-white"}`}
            >
              {translate(label)}
            </button>
          ))}
        </div>
        {filteredItems.length ? (
          <div className="grid gap-md sm:grid-cols-2 xl:grid-cols-3">
            {filteredItems.map((product) => {
              const isLocal = customItems.some(
                (item) => item.slug === product.slug,
              );
              return (
                <article
                  key={product.slug}
                  className="overflow-hidden rounded-panel border border-rule bg-white"
                >
                  <div className="relative aspect-[4/3] bg-beige">
                    <Image
                      src={product.image}
                      alt={product.name}
                      fill
                      unoptimized={product.image.startsWith("data:")}
                      sizes="(max-width: 768px) 100vw, 33vw"
                      className="object-cover"
                    />
                  </div>
                  <div className="flex items-start justify-between gap-sm p-md">
                    <div className="min-w-0">
                      <h3 className="font-title text-body-md font-semibold">
                        {product.name}
                      </h3>
                      <p className="mt-xs text-body-sm text-text-muted">
                        {translate(product.category)} · {formatRupiah(product.price)}
                      </p>
                      <span className="mt-sm inline-flex rounded-control bg-beige px-sm py-xs text-label-md">
                        {translate(isLocal ? "This browser only" : "Existing menu")}
                      </span>
                    </div>
                    {isLocal ? (
                      <button
                        type="button"
                        aria-pressed={product.available}
                        onClick={() =>
                          setItemAvailability(product.slug, !product.available)
                        }
                        className="shrink-0 rounded-control border border-rule px-sm py-xs text-body-sm transition-colors hover:bg-beige"
                      >
                        {translate(product.available ? "Mark unavailable" : "Make available")}
                      </button>
                    ) : null}
                  </div>
                </article>
              );
            })}
          </div>
        ) : (
          <p className="rounded-panel border border-rule bg-white p-lg text-center text-body-sm text-text-muted">
            {translate("No menu items match these filters.")}
          </p>
        )}
      </section>
    </main>
  );
}
