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
    readonly code:
      | "INGREDIENT_NOT_FOUND"
      | "INGREDIENT_INACTIVE"
      | "MENU_ITEM_FORBIDDEN"
      | "MENU_ITEM_NOT_FOUND"
      | "MENU_ITEM_HISTORY_LOCKED",
    message: string,
  ) {
    super(message);
    this.name = "MenuItemServiceError";
  }
}

export type MenuItemViewerRole = "OWNER" | "STAFF";
export type UpdateMenuItemInput = Partial<CreateMenuItemInput>;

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

export async function listMenuItems(isActive?: boolean) {
  const menuItems = await prisma.menu_items.findMany({
    where: isActive === undefined ? {} : { is_active: isActive },
    orderBy: [{ is_active: "desc" }, { name: "asc" }],
    select: menuItemSelect,
  });

  return menuItems.map(serializeMenuItem);
}

function requireOwner(role: MenuItemViewerRole) {
  if (role !== "OWNER") {
    throw new MenuItemServiceError(
      "MENU_ITEM_FORBIDDEN",
      "Hanya OWNER yang dapat mengelola menu",
    );
  }
}

async function validateRecipes(
  database: Prisma.TransactionClient,
  recipes: CreateMenuItemInput["recipes"],
) {
  const ingredients = await database.ingredients.findMany({
    where: {
      id: { in: recipes.map((recipe) => recipe.ingredientId) },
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

  for (const recipe of recipes) {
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
}

export async function createMenuItem(
  input: CreateMenuItemInput,
  role: MenuItemViewerRole,
) {
  requireOwner(role);

  return prisma.$transaction(async (database) => {
    await validateRecipes(database, input.recipes);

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

export async function updateMenuItem(
  id: bigint,
  input: UpdateMenuItemInput,
  role: MenuItemViewerRole,
) {
  requireOwner(role);

  return prisma.$transaction(async (database) => {
    const current = await database.menu_items.findUnique({
      where: { id },
      select: {
        id: true,
        sku: true,
        name: true,
        transaction_items: { select: { id: true }, take: 1 },
      },
    });

    if (!current) {
      throw new MenuItemServiceError(
        "MENU_ITEM_NOT_FOUND",
        "Menu tidak ditemukan",
      );
    }

    const hasHistory = current.transaction_items.length > 0;
    if (
      hasHistory &&
      ((input.sku !== undefined && input.sku !== current.sku) ||
        (input.name !== undefined && input.name !== current.name))
    ) {
      throw new MenuItemServiceError(
        "MENU_ITEM_HISTORY_LOCKED",
        "SKU dan nama menu dengan histori transaksi tidak dapat diubah",
      );
    }

    if (input.recipes !== undefined) {
      await validateRecipes(database, input.recipes);
      await database.menu_item_ingredients.deleteMany({
        where: { menu_item_id: id },
      });
      await database.menu_item_ingredients.createMany({
        data: input.recipes.map((recipe) => ({
          menu_item_id: id,
          ingredient_id: recipe.ingredientId,
          quantity: recipe.quantity,
        })),
      });
    }

    await database.menu_items.update({
      where: { id },
      data: {
        ...(input.sku !== undefined && { sku: input.sku }),
        ...(input.name !== undefined && { name: input.name }),
        ...(input.sellingPrice !== undefined && {
          selling_price: input.sellingPrice,
        }),
        ...(input.description !== undefined && {
          description: input.description,
        }),
        updated_at: new Date(),
      },
    });

    const updated = await database.menu_items.findUnique({
      where: { id },
      select: menuItemSelect,
    });
    if (!updated) {
      throw new MenuItemServiceError(
        "MENU_ITEM_NOT_FOUND",
        "Menu tidak ditemukan",
      );
    }

    return serializeMenuItem(updated);
  });
}

export async function deleteMenuItem(
  id: bigint,
  role: MenuItemViewerRole,
) {
  requireOwner(role);

  try {
    return await prisma.$transaction(async (database) => {
      const menuItem = await database.menu_items.findUnique({
        where: { id },
        select: {
          id: true,
          is_active: true,
          transaction_items: { select: { id: true }, take: 1 },
        },
      });

      if (!menuItem) {
        throw new MenuItemServiceError(
          "MENU_ITEM_NOT_FOUND",
          "Menu tidak ditemukan",
        );
      }

      if (menuItem.transaction_items.length > 0) {
        await database.menu_items.update({
          where: { id },
          data: { is_active: false, updated_at: new Date() },
        });
        return { id: id.toString(), isActive: false, deleted: false };
      }

      await database.menu_items.delete({ where: { id } });
      return { id: id.toString(), isActive: false, deleted: true };
    });
  } catch (error) {
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2003"
    ) {
      await prisma.menu_items.update({
        where: { id },
        data: { is_active: false, updated_at: new Date() },
      });
      return { id: id.toString(), isActive: false, deleted: false };
    }
    throw error;
  }
}
