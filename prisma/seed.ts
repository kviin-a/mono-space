import { prisma } from "../src/lib/prisma";
import { hashPassword } from "../src/lib/password";

const categories = [
  { name: "Coffee", description: "Biji kopi dan bahan dasar kopi" },
  { name: "Dairy", description: "Susu dan produk olahan susu" },
  { name: "Sweetener", description: "Gula dan pemanis" },
];

const demoIngredients = [
  {
    sku: "DEMO-COFFEE-ARABICA",
    name: "Biji Kopi Arabika Demo",
    unit: "kg",
    minimumStock: 5,
    purchasePrice: 180000,
    quantity: 12,
    categoryName: "Coffee",
    supplierName: "Demo Roastery",
  },
  {
    sku: "DEMO-DAIRY-MILK",
    name: "Susu Segar Demo",
    unit: "L",
    minimumStock: 6,
    purchasePrice: 18000,
    quantity: 4,
    categoryName: "Dairy",
    supplierName: "Demo Dairy Supplier",
  },
  {
    sku: "DEMO-SWEETENER-PALM",
    name: "Gula Aren Demo",
    unit: "kg",
    minimumStock: 2,
    purchasePrice: 35000,
    quantity: 3,
    categoryName: "Sweetener",
    supplierName: "Demo Sweetener Supplier",
  },
];

const demoMenuItem = {
  sku: "DEMO-COFFEE-LATTE",
  name: "Kopi Susu Demo",
  sellingPrice: 28000,
  description: "Menu demo dengan resep bahan untuk uji transaksi.",
  recipes: [
    { ingredientSku: "DEMO-COFFEE-ARABICA", quantity: 0.018 },
    { ingredientSku: "DEMO-DAIRY-MILK", quantity: 0.2 },
    { ingredientSku: "DEMO-SWEETENER-PALM", quantity: 0.015 },
  ],
};

async function getOrCreateSupplier(name: string) {
  const existing = await prisma.suppliers.findFirst({
    where: { name },
    select: { id: true },
  });

  if (existing) {
    return existing.id;
  }

  const supplier = await prisma.suppliers.create({
    data: { name },
    select: { id: true },
  });

  return supplier.id;
}

function getOwnerSeedConfig() {
  const name = process.env.OWNER_NAME?.trim() ?? "";
  const email = process.env.OWNER_EMAIL?.trim().toLowerCase() ?? "";
  const password = process.env.OWNER_PASSWORD ?? "";
  const hasAnyValue = Boolean(name || email || password);

  if (!hasAnyValue) {
    return null;
  }

  if (!name || name.length > 120 || !email || !password) {
    throw new Error(
      "OWNER_NAME, OWNER_EMAIL, and OWNER_PASSWORD must all be set to create the owner account",
    );
  }

  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 190) {
    throw new Error("OWNER_EMAIL must be a valid email address");
  }

  if (password.length < 12 || password.length > 1024) {
    throw new Error("OWNER_PASSWORD must be between 12 and 1024 characters");
  }

  return { name, email, password };
}

async function seedOwnerAccount(config: {
  name: string;
  email: string;
  password: string;
}) {
  const existingUser = await prisma.users.findUnique({
    where: { email: config.email },
    select: { role: true, is_active: true },
  });

  if (existingUser) {
    if (existingUser.role !== "OWNER" || !existingUser.is_active) {
      throw new Error(
        "The configured owner email already belongs to an inactive or non-owner account",
      );
    }

    console.info("Owner account already exists; its password was not changed.");
    return;
  }

  await prisma.users.create({
    data: {
      name: config.name,
      email: config.email,
      password_hash: await hashPassword(config.password),
      role: "OWNER",
    },
  });

  console.info(`Created owner account for ${config.email}.`);
}

async function main() {
  const ownerConfig = getOwnerSeedConfig();
  const categoryIds = new Map<string, bigint>();
  const ingredientIds = new Map<string, bigint>();

  for (const category of categories) {
    const savedCategory = await prisma.categories.upsert({
      where: { name: category.name },
      update: { description: category.description },
      create: category,
      select: { id: true },
    });

    categoryIds.set(category.name, savedCategory.id);
  }

  for (const item of demoIngredients) {
    const categoryId = categoryIds.get(item.categoryName);

    if (!categoryId) {
      throw new Error(`Seed category not found: ${item.categoryName}`);
    }

    const supplierId = await getOrCreateSupplier(item.supplierName);
    const ingredient = await prisma.ingredients.upsert({
      where: { sku: item.sku },
      update: {
        name: item.name,
        unit: item.unit,
        minimum_stock: item.minimumStock,
        purchase_price: item.purchasePrice,
        category_id: categoryId,
        default_supplier_id: supplierId,
      },
      create: {
        sku: item.sku,
        name: item.name,
        unit: item.unit,
        minimum_stock: item.minimumStock,
        purchase_price: item.purchasePrice,
        category_id: categoryId,
        default_supplier_id: supplierId,
      },
      select: { id: true },
    });
    ingredientIds.set(item.sku, ingredient.id);

    await prisma.$transaction(async (transaction) => {
      const existingInventory = await transaction.inventory.findUnique({
        where: { ingredient_id: ingredient.id },
        select: { id: true },
      });

      if (existingInventory) {
        return;
      }

      await transaction.inventory.create({
        data: {
          ingredient_id: ingredient.id,
          quantity: item.quantity,
        },
      });

      if (item.quantity > 0) {
        await transaction.stock_movements.create({
          data: {
            ingredient_id: ingredient.id,
            movement_type: "ADJUSTMENT_IN",
            quantity: item.quantity,
            reference_type: "SEED",
            reference_id: ingredient.id,
            notes: "Initial demo stock",
          },
        });
      }
    });
  }

  const menuItem = await prisma.menu_items.upsert({
    where: { sku: demoMenuItem.sku },
    update: {
      name: demoMenuItem.name,
      selling_price: demoMenuItem.sellingPrice,
      description: demoMenuItem.description,
    },
    create: {
      sku: demoMenuItem.sku,
      name: demoMenuItem.name,
      selling_price: demoMenuItem.sellingPrice,
      description: demoMenuItem.description,
    },
    select: { id: true },
  });

  for (const recipe of demoMenuItem.recipes) {
    const ingredientId = ingredientIds.get(recipe.ingredientSku);

    if (!ingredientId) {
      throw new Error(`Seed recipe ingredient not found: ${recipe.ingredientSku}`);
    }

    await prisma.menu_item_ingredients.upsert({
      where: {
        menu_item_id_ingredient_id: {
          menu_item_id: menuItem.id,
          ingredient_id: ingredientId,
        },
      },
      update: { quantity: recipe.quantity },
      create: {
        menu_item_id: menuItem.id,
        ingredient_id: ingredientId,
        quantity: recipe.quantity,
      },
    });
  }

  console.info(`Seeded ${demoIngredients.length} demo ingredients.`);
  console.info(`Seeded demo menu ${demoMenuItem.sku} with its recipe.`);

  if (ownerConfig) {
    await seedOwnerAccount(ownerConfig);
  } else {
    console.info(
      "Owner account skipped; set OWNER_NAME, OWNER_EMAIL, and OWNER_PASSWORD to provision one.",
    );
  }
}

main()
  .catch((error: unknown) => {
    console.error("Prisma seed failed:", error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });