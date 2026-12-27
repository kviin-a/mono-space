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

export async function listSuppliers(
  role: SupplierViewerRole,
  isActive?: boolean,
) {
  const suppliers = await prisma.suppliers.findMany({
    where: isActive === undefined ? {} : { is_active: isActive },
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
    message = "Hanya OWNER yang dapat mengelola supplier",
  ) {
    super(message);
    this.name = "SupplierPermissionError";
  }
}


export class SupplierServiceError extends Error {
  constructor(
    readonly code: "SUPPLIER_NOT_FOUND",
    message: string,
  ) {
    super(message);
    this.name = "SupplierServiceError";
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

export async function updateSupplier(
  id: bigint,
  input: CreateSupplierInput,
  role: SupplierViewerRole,
) {
  if (role !== "OWNER") {
    throw new SupplierPermissionError();
  }

  const updated = await prisma.suppliers.updateMany({
    where: { id },
    data: {
      name: input.name,
      contact_person: input.contactPerson,
      phone: input.phone,
      email: input.email,
      address: input.address,
      notes: input.notes,
      updated_at: new Date(),
    },
  });

  if (updated.count === 0) {
    throw new SupplierServiceError(
      "SUPPLIER_NOT_FOUND",
      "Supplier tidak ditemukan",
    );
  }

  const supplier = await prisma.suppliers.findUnique({
    where: { id },
    select: supplierSelect,
  });

  if (!supplier) {
    throw new SupplierServiceError(
      "SUPPLIER_NOT_FOUND",
      "Supplier tidak ditemukan",
    );
  }

  return serializeSupplier(supplier, role);
}

export async function deleteSupplier(
  id: bigint,
  role: SupplierViewerRole,
) {
  if (role !== "OWNER") {
    throw new SupplierPermissionError();
  }

  const supplier = await prisma.suppliers.findUnique({
    where: { id },
    select: {
      id: true,
      _count: {
        select: {
          ingredients: true,
          purchases: true,
        },
      },
    },
  });

  if (!supplier) {
    throw new SupplierServiceError(
      "SUPPLIER_NOT_FOUND",
      "Supplier tidak ditemukan",
    );
  }

  if (supplier._count.ingredients > 0 || supplier._count.purchases > 0) {
    await prisma.suppliers.update({
      where: { id },
      data: { is_active: false, updated_at: new Date() },
    });
    return { id: id.toString(), isActive: false, deleted: false };
  }

  try {
    await prisma.suppliers.delete({ where: { id } });
    return { id: id.toString(), isActive: false, deleted: true };
  } catch (error) {
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2003"
    ) {
      await prisma.suppliers.update({
        where: { id },
        data: { is_active: false, updated_at: new Date() },
      });
      return { id: id.toString(), isActive: false, deleted: false };
    }
    throw error;
  }
}