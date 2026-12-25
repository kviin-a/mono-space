import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";

export type CreateMenuItemInput = {
  sku: string;
  name: string;
  sellingPrice: number;
  description: string | null;
  recipes: {
    ingredientId: bigint;
    quantity: number;
  }[];
};

export class MenuItemServiceError extends Error {
  constructor(
    readonly code: "INGREDIENT_NOT_FOUND" | "INGREDIENT_INACTIVE",
    message: string,
  ) {
    super(message);
    this.name = "MenuItemServiceError";
  }
}

const menuItemSelect = {
  id: true,
  sku: true,
  name: true,
  selling_price: true,
  description: true,
  is_active: true,
  created_at: true,
  updated_at: true,
  menu_item_ingredients: {
    select: {
      quantity: true,
      ingredients: {
        select: {
          id: true,
          sku: true,
          name: true,
          unit: true,
        },
      },
    },
  },
} satisfies Prisma.menu_itemsSelect;

type MenuItemRecord = Prisma.menu_itemsGetPayload<{
  select: typeof menuItemSelect;
}>;

function serializeMenuItem(menuItem: MenuItemRecord) {
  return {
    id: menuItem.id.toString(),
    sku: menuItem.sku,
    name: menuItem.name,
    sellingPrice: menuItem.selling_price.toString(),
    description: menuItem.description,
    isActive: menuItem.is_active,
    createdAt: menuItem.created_at.toISOString(),
    updatedAt: menuItem.updated_at.toISOString(),
    recipes: menuItem.menu_item_ingredients.map((recipe) => ({
      ingredientId: recipe.ingredients.id.toString(),
      sku: recipe.ingredients.sku,
      name: recipe.ingredients.name,
      unit: recipe.ingredients.unit,
      quantity: recipe.quantity.toString(),
    })),
  };
}

export async function listMenuItems() {
  const menuItems = await prisma.menu_items.findMany({
    orderBy: [{ is_active: "desc" }, { name: "asc" }],
    select: menuItemSelect,
  });

  return menuItems.map(serializeMenuItem);
}

export async function createMenuItem(input: CreateMenuItemInput) {
  return prisma.$transaction(async (database) => {
    const ingredients = await database.ingredients.findMany({
      where: {
        id: { in: input.recipes.map((recipe) => recipe.ingredientId) },
      },
      select: {
        id: true,
        name: true,
        is_active: true,
      },
    });
    const ingredientsById = new Map(
      ingredients.map((ingredient) => [ingredient.id, ingredient]),
    );

    for (const recipe of input.recipes) {
      const ingredient = ingredientsById.get(recipe.ingredientId);

      if (!ingredient) {
        throw new MenuItemServiceError(
          "INGREDIENT_NOT_FOUND",
          `Bahan dengan ID ${recipe.ingredientId.toString()} tidak ditemukan`,
        );
      }

      if (!ingredient.is_active) {
        throw new MenuItemServiceError(
          "INGREDIENT_INACTIVE",
          `Bahan "${ingredient.name}" tidak aktif`,
        );
      }
    }

    const menuItem = await database.menu_items.create({
      data: {
        sku: input.sku,
        name: input.name,
        selling_price: input.sellingPrice,
        description: input.description,
        menu_item_ingredients: {
          create: input.recipes.map((recipe) => ({
            ingredient_id: recipe.ingredientId,
            quantity: recipe.quantity,
          })),
        },
      },
      select: { id: true },
    });

    const createdMenuItem = await database.menu_items.findUnique({
      where: { id: menuItem.id },
      select: menuItemSelect,
    });

    if (!createdMenuItem) {
      throw new Error("Created menu item could not be loaded");
    }

    return serializeMenuItem(createdMenuItem);
  });
}
