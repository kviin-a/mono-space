import { prisma } from "../src/lib/prisma";

const categories = [
  { name: "Coffee", description: "Biji kopi dan bahan dasar minuman kopi" },
  { name: "Dairy", description: "Susu dan produk olahan susu" },
  { name: "Sweetener", description: "Gula dan pemanis" },
  { name: "Syrup", description: "Sirup untuk minuman" },
  { name: "Beverage Powder", description: "Bubuk minuman non-kopi" },
  { name: "Tea", description: "Teh dan bahan minuman teh" },
  { name: "Grains", description: "Beras dan bahan berbasis serealia" },
  { name: "Protein", description: "Daging dan telur" },
  { name: "Produce", description: "Sayur dan buah" },
  { name: "Condiments", description: "Saus dan bumbu" },
  { name: "Cooking", description: "Bahan untuk proses memasak" },
  { name: "Bakery", description: "Roti dan bahan roti" },
  { name: "Seafood", description: "Ikan dan hasil laut" },
  { name: "Dessert", description: "Bahan untuk makanan penutup" },
];

type IngredientSeed = {
  sku: string;
  name: string;
  category: string;
  unit: string;
  purchasePrice: string;
};

const ingredients: IngredientSeed[] = [
  { sku: "MS-ING-COFFEE-BEANS", name: "Biji Kopi", category: "Coffee", unit: "g", purchasePrice: "180.00" },
  { sku: "MS-ING-FRESH-MILK", name: "Susu Segar", category: "Dairy", unit: "ml", purchasePrice: "20.00" },
  { sku: "MS-ING-PALM-SYRUP", name: "Sirup Gula Aren", category: "Syrup", unit: "ml", purchasePrice: "45.00" },
  { sku: "MS-ING-SIMPLE-SYRUP", name: "Simple Syrup", category: "Sweetener", unit: "ml", purchasePrice: "20.00" },
  { sku: "MS-ING-CARAMEL-SAUCE", name: "Saus Karamel", category: "Syrup", unit: "ml", purchasePrice: "70.00" },
  { sku: "MS-ING-WATER", name: "Air Minum", category: "Beverage Powder", unit: "ml", purchasePrice: "0.01" },
  { sku: "MS-ING-ICE", name: "Es Batu", category: "Beverage Powder", unit: "g", purchasePrice: "0.02" },
  { sku: "MS-ING-MATCHA", name: "Bubuk Matcha", category: "Beverage Powder", unit: "g", purchasePrice: "900.00" },
  { sku: "MS-ING-CHOCOLATE-POWDER", name: "Bubuk Cokelat Minuman", category: "Beverage Powder", unit: "g", purchasePrice: "250.00" },
  { sku: "MS-ING-RED-VELVET-POWDER", name: "Bubuk Red Velvet", category: "Beverage Powder", unit: "g", purchasePrice: "250.00" },
  { sku: "MS-ING-TEA-BAG", name: "Teh Hitam Celup", category: "Tea", unit: "pcs", purchasePrice: "1500.00" },
  { sku: "MS-ING-LEMON-JUICE", name: "Jus Lemon", category: "Produce", unit: "ml", purchasePrice: "60.00" },
  { sku: "MS-ING-COOKED-RICE", name: "Nasi Matang", category: "Grains", unit: "g", purchasePrice: "25.00" },
  { sku: "MS-ING-CHICKEN", name: "Daging Ayam", category: "Protein", unit: "g", purchasePrice: "65.00" },
  { sku: "MS-ING-EGG", name: "Telur Ayam", category: "Protein", unit: "pcs", purchasePrice: "2500.00" },
  { sku: "MS-ING-MIXED-VEGETABLES", name: "Sayuran Campur", category: "Produce", unit: "g", purchasePrice: "35.00" },
  { sku: "MS-ING-SOY-SAUCE", name: "Kecap Asin", category: "Condiments", unit: "ml", purchasePrice: "50.00" },
  { sku: "MS-ING-COOKING-OIL", name: "Minyak Goreng", category: "Cooking", unit: "ml", purchasePrice: "25.00" },
  { sku: "MS-ING-TERIYAKI-SAUCE", name: "Saus Teriyaki", category: "Condiments", unit: "ml", purchasePrice: "60.00" },
  { sku: "MS-ING-SESAME", name: "Wijen", category: "Condiments", unit: "g", purchasePrice: "300.00" },
  { sku: "MS-ING-BREADCRUMBS", name: "Tepung Roti", category: "Bakery", unit: "g", purchasePrice: "80.00" },
  { sku: "MS-ING-WHEAT-FLOUR", name: "Tepung Terigu", category: "Grains", unit: "g", purchasePrice: "20.00" },
  { sku: "MS-ING-BREAD", name: "Roti Tawar", category: "Bakery", unit: "pcs", purchasePrice: "1200.00" },
  { sku: "MS-ING-TUNA", name: "Ikan Tuna", category: "Seafood", unit: "g", purchasePrice: "150.00" },
  { sku: "MS-ING-MAYONNAISE", name: "Mayones", category: "Condiments", unit: "g", purchasePrice: "45.00" },
  { sku: "MS-ING-LETTUCE", name: "Selada", category: "Produce", unit: "g", purchasePrice: "40.00" },
  { sku: "MS-ING-POTATO", name: "Kentang", category: "Produce", unit: "g", purchasePrice: "30.00" },
  { sku: "MS-ING-SALT", name: "Garam", category: "Condiments", unit: "g", purchasePrice: "10.00" },
  { sku: "MS-ING-BANANA", name: "Pisang", category: "Produce", unit: "pcs", purchasePrice: "1500.00" },
  { sku: "MS-ING-SUGAR", name: "Gula Pasir", category: "Sweetener", unit: "g", purchasePrice: "20.00" },
  { sku: "MS-ING-CHOCOLATE-SPREAD", name: "Selai Cokelat", category: "Dessert", unit: "g", purchasePrice: "150.00" },
  { sku: "MS-ING-CHEDDAR", name: "Keju Cheddar", category: "Dairy", unit: "g", purchasePrice: "120.00" },
  { sku: "MS-ING-MARGARINE", name: "Margarin", category: "Dairy", unit: "g", purchasePrice: "30.00" },
  { sku: "MS-ING-DARK-CHOCOLATE", name: "Cokelat Masak", category: "Dessert", unit: "g", purchasePrice: "180.00" },
  { sku: "MS-ING-BUTTER", name: "Mentega", category: "Dairy", unit: "g", purchasePrice: "150.00" },
  { sku: "MS-ING-CREAM-CHEESE", name: "Krim Keju", category: "Dairy", unit: "g", purchasePrice: "220.00" },
  { sku: "MS-ING-BISCUIT-CRUMBS", name: "Remah Biskuit", category: "Dessert", unit: "g", purchasePrice: "70.00" },
  { sku: "MS-ING-WHIPPING-CREAM", name: "Krim Kocok", category: "Dairy", unit: "ml", purchasePrice: "90.00" },
  { sku: "MS-ING-MASCARPONE", name: "Keju Mascarpone", category: "Dairy", unit: "g", purchasePrice: "300.00" },
  { sku: "MS-ING-LADYFINGER", name: "Biskuit Ladyfinger", category: "Dessert", unit: "g", purchasePrice: "120.00" },
  { sku: "MS-ING-COCOA", name: "Bubuk Kakao", category: "Dessert", unit: "g", purchasePrice: "250.00" },
];

type RecipeSeed = { ingredientSku: string; quantity: string };
type MenuSeed = {
  sku: string;
  name: string;
  sellingPrice: string;
  description: string;
  recipes: RecipeSeed[];
};

const menuItems: MenuSeed[] = [
  {
    sku: "MS-COF-001",
    name: "Kopi Susu Gula Aren",
    sellingPrice: "22000",
    description: "Minuman kopi. Espresso, susu, dan sirup gula aren. Resep awal perkiraan.",
    recipes: [
      { ingredientSku: "MS-ING-COFFEE-BEANS", quantity: "18.000" },
      { ingredientSku: "MS-ING-FRESH-MILK", quantity: "120.000" },
      { ingredientSku: "MS-ING-PALM-SYRUP", quantity: "20.000" },
      { ingredientSku: "MS-ING-ICE", quantity: "100.000" },
    ],
  },
  {
    sku: "MS-COF-002",
    name: "Es Kopi Susu",
    sellingPrice: "20000",
    description: "Minuman kopi. Espresso, susu, dan simple syrup, disajikan dingin. Resep awal perkiraan.",
    recipes: [
      { ingredientSku: "MS-ING-COFFEE-BEANS", quantity: "18.000" },
      { ingredientSku: "MS-ING-FRESH-MILK", quantity: "100.000" },
      { ingredientSku: "MS-ING-SIMPLE-SYRUP", quantity: "15.000" },
      { ingredientSku: "MS-ING-ICE", quantity: "100.000" },
    ],
  },
  {
    sku: "MS-COF-003",
    name: "Americano",
    sellingPrice: "18000",
    description: "Minuman kopi. Espresso dengan air, tersedia untuk penyajian dingin. Resep awal perkiraan.",
    recipes: [
      { ingredientSku: "MS-ING-COFFEE-BEANS", quantity: "18.000" },
      { ingredientSku: "MS-ING-WATER", quantity: "150.000" },
      { ingredientSku: "MS-ING-ICE", quantity: "100.000" },
    ],
  },
  {
    sku: "MS-COF-004",
    name: "Cappuccino",
    sellingPrice: "25000",
    description: "Minuman kopi. Espresso dengan susu bertekstur. Resep awal perkiraan.",
    recipes: [
      { ingredientSku: "MS-ING-COFFEE-BEANS", quantity: "18.000" },
      { ingredientSku: "MS-ING-FRESH-MILK", quantity: "150.000" },
    ],
  },
  {
    sku: "MS-COF-005",
    name: "Cafe Latte",
    sellingPrice: "25000",
    description: "Minuman kopi. Espresso dengan susu steamed. Resep awal perkiraan.",
    recipes: [
      { ingredientSku: "MS-ING-COFFEE-BEANS", quantity: "18.000" },
      { ingredientSku: "MS-ING-FRESH-MILK", quantity: "200.000" },
    ],
  },
  {
    sku: "MS-COF-006",
    name: "Caramel Macchiato",
    sellingPrice: "29000",
    description: "Minuman kopi. Espresso, susu, dan saus karamel. Resep awal perkiraan.",
    recipes: [
      { ingredientSku: "MS-ING-COFFEE-BEANS", quantity: "18.000" },
      { ingredientSku: "MS-ING-FRESH-MILK", quantity: "180.000" },
      { ingredientSku: "MS-ING-CARAMEL-SAUCE", quantity: "20.000" },
      { ingredientSku: "MS-ING-ICE", quantity: "100.000" },
    ],
  },
  {
    sku: "MS-NON-001",
    name: "Matcha Latte",
    sellingPrice: "28000",
    description: "Minuman non-kopi. Matcha, susu, dan pemanis. Resep awal perkiraan.",
    recipes: [
      { ingredientSku: "MS-ING-MATCHA", quantity: "5.000" },
      { ingredientSku: "MS-ING-FRESH-MILK", quantity: "200.000" },
      { ingredientSku: "MS-ING-SIMPLE-SYRUP", quantity: "15.000" },
      { ingredientSku: "MS-ING-ICE", quantity: "100.000" },
    ],
  },
  {
    sku: "MS-NON-002",
    name: "Es Cokelat",
    sellingPrice: "25000",
    description: "Minuman non-kopi. Cokelat dan susu, disajikan dingin. Resep awal perkiraan.",
    recipes: [
      { ingredientSku: "MS-ING-CHOCOLATE-POWDER", quantity: "30.000" },
      { ingredientSku: "MS-ING-FRESH-MILK", quantity: "200.000" },
      { ingredientSku: "MS-ING-SIMPLE-SYRUP", quantity: "10.000" },
      { ingredientSku: "MS-ING-ICE", quantity: "100.000" },
    ],
  },
  {
    sku: "MS-NON-003",
    name: "Red Velvet Latte",
    sellingPrice: "27000",
    description: "Minuman non-kopi. Red velvet dan susu. Resep awal perkiraan.",
    recipes: [
      { ingredientSku: "MS-ING-RED-VELVET-POWDER", quantity: "25.000" },
      { ingredientSku: "MS-ING-FRESH-MILK", quantity: "200.000" },
      { ingredientSku: "MS-ING-SIMPLE-SYRUP", quantity: "10.000" },
      { ingredientSku: "MS-ING-ICE", quantity: "100.000" },
    ],
  },
  {
    sku: "MS-NON-004",
    name: "Lemon Tea",
    sellingPrice: "18000",
    description: "Minuman non-kopi. Teh hitam dan lemon, disajikan dingin. Resep awal perkiraan.",
    recipes: [
      { ingredientSku: "MS-ING-TEA-BAG", quantity: "1.000" },
      { ingredientSku: "MS-ING-LEMON-JUICE", quantity: "20.000" },
      { ingredientSku: "MS-ING-SIMPLE-SYRUP", quantity: "15.000" },
      { ingredientSku: "MS-ING-WATER", quantity: "180.000" },
      { ingredientSku: "MS-ING-ICE", quantity: "100.000" },
    ],
  },
  {
    sku: "MS-FOOD-001",
    name: "Nasi Goreng Kampung",
    sellingPrice: "32000",
    description: "Makanan utama. Nasi goreng dengan ayam, telur, dan sayuran. Resep awal perkiraan.",
    recipes: [
      { ingredientSku: "MS-ING-COOKED-RICE", quantity: "200.000" },
      { ingredientSku: "MS-ING-CHICKEN", quantity: "50.000" },
      { ingredientSku: "MS-ING-EGG", quantity: "1.000" },
      { ingredientSku: "MS-ING-MIXED-VEGETABLES", quantity: "30.000" },
      { ingredientSku: "MS-ING-SOY-SAUCE", quantity: "10.000" },
      { ingredientSku: "MS-ING-COOKING-OIL", quantity: "10.000" },
    ],
  },
  {
    sku: "MS-FOOD-002",
    name: "Rice Bowl Ayam Teriyaki",
    sellingPrice: "35000",
    description: "Makanan utama. Nasi, ayam teriyaki, dan wijen. Resep awal perkiraan.",
    recipes: [
      { ingredientSku: "MS-ING-COOKED-RICE", quantity: "200.000" },
      { ingredientSku: "MS-ING-CHICKEN", quantity: "100.000" },
      { ingredientSku: "MS-ING-TERIYAKI-SAUCE", quantity: "25.000" },
      { ingredientSku: "MS-ING-SESAME", quantity: "2.000" },
      { ingredientSku: "MS-ING-MIXED-VEGETABLES", quantity: "30.000" },
    ],
  },
  {
    sku: "MS-FOOD-003",
    name: "Chicken Katsu Rice",
    sellingPrice: "36000",
    description: "Makanan utama. Ayam katsu dengan nasi dan sayuran. Resep awal perkiraan.",
    recipes: [
      { ingredientSku: "MS-ING-COOKED-RICE", quantity: "200.000" },
      { ingredientSku: "MS-ING-CHICKEN", quantity: "100.000" },
      { ingredientSku: "MS-ING-BREADCRUMBS", quantity: "25.000" },
      { ingredientSku: "MS-ING-WHEAT-FLOUR", quantity: "10.000" },
      { ingredientSku: "MS-ING-EGG", quantity: "0.500" },
      { ingredientSku: "MS-ING-COOKING-OIL", quantity: "20.000" },
      { ingredientSku: "MS-ING-MIXED-VEGETABLES", quantity: "30.000" },
    ],
  },
  {
    sku: "MS-FOOD-004",
    name: "Tuna Sandwich",
    sellingPrice: "29000",
    description: "Makanan ringan. Roti isi tuna, mayones, dan selada. Resep awal perkiraan.",
    recipes: [
      { ingredientSku: "MS-ING-BREAD", quantity: "2.000" },
      { ingredientSku: "MS-ING-TUNA", quantity: "60.000" },
      { ingredientSku: "MS-ING-MAYONNAISE", quantity: "15.000" },
      { ingredientSku: "MS-ING-LETTUCE", quantity: "15.000" },
    ],
  },
  {
    sku: "MS-SNACK-001",
    name: "French Fries",
    sellingPrice: "20000",
    description: "Snack. Kentang goreng dengan sedikit garam. Resep awal perkiraan.",
    recipes: [
      { ingredientSku: "MS-ING-POTATO", quantity: "150.000" },
      { ingredientSku: "MS-ING-COOKING-OIL", quantity: "25.000" },
      { ingredientSku: "MS-ING-SALT", quantity: "2.000" },
    ],
  },
  {
    sku: "MS-SNACK-002",
    name: "Pisang Goreng",
    sellingPrice: "18000",
    description: "Snack lokal. Pisang goreng dengan adonan tepung. Resep awal perkiraan.",
    recipes: [
      { ingredientSku: "MS-ING-BANANA", quantity: "2.000" },
      { ingredientSku: "MS-ING-WHEAT-FLOUR", quantity: "40.000" },
      { ingredientSku: "MS-ING-SUGAR", quantity: "5.000" },
      { ingredientSku: "MS-ING-COOKING-OIL", quantity: "25.000" },
    ],
  },
  {
    sku: "MS-SNACK-003",
    name: "Roti Bakar Cokelat Keju",
    sellingPrice: "25000",
    description: "Snack lokal. Roti panggang dengan cokelat, keju, dan margarin. Resep awal perkiraan.",
    recipes: [
      { ingredientSku: "MS-ING-BREAD", quantity: "2.000" },
      { ingredientSku: "MS-ING-CHOCOLATE-SPREAD", quantity: "25.000" },
      { ingredientSku: "MS-ING-CHEDDAR", quantity: "20.000" },
      { ingredientSku: "MS-ING-MARGARINE", quantity: "8.000" },
    ],
  },
  {
    sku: "MS-DESSERT-001",
    name: "Brownies Cokelat",
    sellingPrice: "20000",
    description: "Dessert. Brownies cokelat per potong. Resep awal perkiraan.",
    recipes: [
      { ingredientSku: "MS-ING-DARK-CHOCOLATE", quantity: "25.000" },
      { ingredientSku: "MS-ING-WHEAT-FLOUR", quantity: "15.000" },
      { ingredientSku: "MS-ING-SUGAR", quantity: "20.000" },
      { ingredientSku: "MS-ING-BUTTER", quantity: "15.000" },
      { ingredientSku: "MS-ING-EGG", quantity: "0.250" },
    ],
  },
  {
    sku: "MS-DESSERT-002",
    name: "Cheesecake",
    sellingPrice: "32000",
    description: "Dessert. Cheesecake dengan dasar biskuit per potong. Resep awal perkiraan.",
    recipes: [
      { ingredientSku: "MS-ING-CREAM-CHEESE", quantity: "50.000" },
      { ingredientSku: "MS-ING-BISCUIT-CRUMBS", quantity: "20.000" },
      { ingredientSku: "MS-ING-SUGAR", quantity: "12.000" },
      { ingredientSku: "MS-ING-WHIPPING-CREAM", quantity: "25.000" },
      { ingredientSku: "MS-ING-EGG", quantity: "0.250" },
    ],
  },
  {
    sku: "MS-DESSERT-003",
    name: "Tiramisu",
    sellingPrice: "30000",
    description: "Dessert. Tiramisu kopi dan mascarpone per potong. Resep awal perkiraan.",
    recipes: [
      { ingredientSku: "MS-ING-MASCARPONE", quantity: "40.000" },
      { ingredientSku: "MS-ING-LADYFINGER", quantity: "30.000" },
      { ingredientSku: "MS-ING-COFFEE-BEANS", quantity: "3.000" },
      { ingredientSku: "MS-ING-COCOA", quantity: "2.000" },
      { ingredientSku: "MS-ING-SUGAR", quantity: "10.000" },
      { ingredientSku: "MS-ING-EGG", quantity: "0.250" },
    ],
  },
];

async function main() {
  const categoryIds = new Map<string, bigint>();
  for (const category of categories) {
    const record = await prisma.categories.upsert({
      where: { name: category.name },
      update: {},
      create: category,
      select: { id: true },
    });
    categoryIds.set(category.name, record.id);
  }

  const ingredientIds = new Map<string, bigint>();
  let ingredientsCreated = 0;
  for (const ingredient of ingredients) {
    const categoryId = categoryIds.get(ingredient.category);
    if (!categoryId) {
      throw new Error(`Kategori bahan tidak ditemukan: ${ingredient.category}`);
    }

    const existing = await prisma.ingredients.findUnique({
      where: { sku: ingredient.sku },
      select: { id: true },
    });
    const record =
      existing ??
      (await prisma.ingredients.create({
        data: {
          sku: ingredient.sku,
          name: ingredient.name,
          category_id: categoryId,
          unit: ingredient.unit,
          minimum_stock: "0.000",
          purchase_price: ingredient.purchasePrice,
          inventory: { create: { quantity: "0.000" } },
        },
        select: { id: true },
      }));

    if (!existing) ingredientsCreated += 1;
    ingredientIds.set(ingredient.sku, record.id);
  }

  let menuItemsCreated = 0;
  let menuItemsSkipped = 0;
  for (const menuItem of menuItems) {
    const existing = await prisma.menu_items.findUnique({
      where: { sku: menuItem.sku },
      select: { id: true },
    });
    if (existing) {
      menuItemsSkipped += 1;
      continue;
    }

    const recipeRows = menuItem.recipes.map((recipe) => {
      const ingredientId = ingredientIds.get(recipe.ingredientSku);
      if (!ingredientId) {
        throw new Error(`Bahan resep tidak ditemukan: ${recipe.ingredientSku}`);
      }

      return { ingredient_id: ingredientId, quantity: recipe.quantity };
    });

    await prisma.menu_items.create({
      data: {
        sku: menuItem.sku,
        name: menuItem.name,
        selling_price: menuItem.sellingPrice,
        description: menuItem.description,
        menu_item_ingredients: { create: recipeRows },
      },
    });
    menuItemsCreated += 1;
  }

  console.info(
    `Katalog awal selesai: ${menuItemsCreated} menu ditambahkan, ${menuItemsSkipped} menu sudah ada, ${ingredientsCreated} bahan baru dibuat dengan stok 0.`,
  );
  console.info(
    "Harga jual, harga beli bahan, dan resep adalah perkiraan awal. Sesuaikan sebelum digunakan untuk operasional.",
  );
}

main()
  .catch((error: unknown) => {
    console.error("Menu catalog seed failed:", error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
