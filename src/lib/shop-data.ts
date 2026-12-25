export type ShopProduct = {
  slug: string;
  name: string;
  description: string;
  shortDescription: string;
  category: string;
  price: number;
  image: string;
  available: boolean;
  featured?: boolean;
};

export const shopProducts: ShopProduct[] = [
  {
    slug: "palm-sugar-latte",
    name: "Palm Sugar Latte",
    description:
      "Double shot house espresso, fresh milk, and organic Javanese palm sugar.",
    shortDescription: "Espresso, fresh milk, palm sugar",
    category: "Coffee",
    price: 28000,
    image: "/customer/image_7.png",
    available: true,
    featured: true,
  },
  {
    slug: "cappuccino",
    name: "Cappuccino",
    description: "House espresso topped with steamed fresh milk and dense microfoam.",
    shortDescription: "House espresso, dense microfoam",
    category: "Coffee",
    price: 30000,
    image: "/customer/image_8.png",
    available: true,
    featured: true,
  },
  {
    slug: "matcha-latte",
    name: "Matcha Latte",
    description: "Ceremonial Uji matcha whisked with cold fresh milk over ice.",
    shortDescription: "Ceremonial Uji matcha, fresh milk",
    category: "Non-coffee",
    price: 32000,
    image: "/customer/image_9.png",
    available: true,
    featured: true,
  },
  {
    slug: "iced-chocolate",
    name: "Iced Chocolate",
    description: "Dark cocoa blended with chilled fresh milk over ice.",
    shortDescription: "Dark cocoa, chilled fresh milk",
    category: "Non-coffee",
    price: 29000,
    image: "/customer/image_3.png",
    available: true,
  },
  {
    slug: "oolong-brew",
    name: "Oolong Brew",
    description: "Whole-leaf roasted oolong steeped to order, served hot or iced.",
    shortDescription: "Whole-leaf roasted oolong",
    category: "Tea",
    price: 24000,
    image: "/customer/image_4.png",
    available: true,
  },
  {
    slug: "butter-croissant",
    name: "Butter Croissant",
    description: "Flaky laminated pastry baked fresh with cultured butter.",
    shortDescription: "Laminated cultured butter pastry",
    category: "Pastry",
    price: 25000,
    image: "/customer/image_10.png",
    available: false,
    featured: true,
  },
  {
    slug: "sourdough-egg-toast",
    name: "Sourdough Egg Toast",
    description: "Country sourdough toast with soft-scrambled egg and greens.",
    shortDescription: "Country sourdough, soft-scrambled egg",
    category: "Light meals",
    price: 38000,
    image: "/customer/image_6.png",
    available: true,
  },
];

export const shopCategories = [
  { name: "Coffee", image: "/customer/image_2.png" },
  { name: "Non-coffee", image: "/customer/image_3.png" },
  { name: "Tea", image: "/customer/image_4.png" },
  { name: "Pastry", image: "/customer/image_5.png" },
  { name: "Light meals", image: "/customer/image_6.png" },
];

export function formatRupiah(amount: number) {
  return `Rp${new Intl.NumberFormat("id-ID").format(amount)}`;
}
