import { prisma } from "../src/lib/prisma";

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

async function main() {
  const categoryIds = new Map<string, bigint>();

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

  console.info(`Seeded ${demoIngredients.length} demo ingredients.`);
}

main()
  .catch((error: unknown) => {
    console.error("Prisma seed failed:", error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });