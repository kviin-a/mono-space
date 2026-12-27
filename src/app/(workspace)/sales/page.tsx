import { listMenuItems } from "@/services/menu-item.service";
import { requireWorkspacePageUser } from "@/lib/workspace-page-auth";
import { SalesForm } from "@/components/sales-form";

type MenuItem = {
  id: string;
  sku: string;
  name: string;
  sellingPrice: string;
  description: string | null;
  isActive: boolean;
  recipes: Array<{
    ingredientId: string;
    sku: string;
    name: string;
    unit: string;
    quantity: string;
  }>;
};

export const instant = false;

export default async function SalesPage() {
  await requireWorkspacePageUser();
  const menuItems = await listMenuItems();

  return <SalesForm menuItems={menuItems as MenuItem[]} />;
}
