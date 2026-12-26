import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";

const supplierSelect = {
  id: true,
  name: true,
  contact_person: true,
  phone: true,
  email: true,
  address: true,
  notes: true,
  is_active: true,
  created_at: true,
  updated_at: true,
} satisfies Prisma.suppliersSelect;

type SupplierRecord = Prisma.suppliersGetPayload<{
  select: typeof supplierSelect;
}>;

export type SupplierViewerRole = "OWNER" | "STAFF";

function serializeSupplier(
  supplier: SupplierRecord,
  role: SupplierViewerRole,
) {
  const isOwner = role === "OWNER";

  return {
    id: supplier.id.toString(),
    name: supplier.name,
    isActive: supplier.is_active,
    createdAt: supplier.created_at.toISOString(),
    updatedAt: supplier.updated_at.toISOString(),
    ...(isOwner && {
      contactPerson: supplier.contact_person,
      phone: supplier.phone,
      email: supplier.email,
      address: supplier.address,
      notes: supplier.notes,
    }),
  };
}

export async function listSuppliers(role: SupplierViewerRole) {
  const suppliers = await prisma.suppliers.findMany({
    orderBy: [{ is_active: "desc" }, { name: "asc" }],
    select: supplierSelect,
  });

  return suppliers.map((supplier) => serializeSupplier(supplier, role));
}

export type CreateSupplierInput = {
  name: string;
  contactPerson: string | null;
  phone: string | null;
  email: string | null;
  address: string | null;
  notes: string | null;
};

export class SupplierPermissionError extends Error {
  constructor(
    readonly code: "SUPPLIER_FORBIDDEN" = "SUPPLIER_FORBIDDEN",
    message = "Hanya OWNER yang dapat menambahkan supplier",
  ) {
    super(message);
    this.name = "SupplierPermissionError";
  }
}

export async function createSupplier(
  input: CreateSupplierInput,
  role: SupplierViewerRole,
) {
  if (role !== "OWNER") {
    throw new SupplierPermissionError();
  }

  const supplier = await prisma.suppliers.create({
    data: {
      name: input.name,
      contact_person: input.contactPerson,
      phone: input.phone,
      email: input.email,
      address: input.address,
      notes: input.notes,
    },
    select: supplierSelect,
  });

  return serializeSupplier(supplier, role);
}