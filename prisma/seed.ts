import { prisma } from "../src/lib/prisma";
import { hashPassword } from "../src/lib/password";

const categories = [
  { name: "Coffee", description: "Biji kopi dan bahan dasar kopi" },
  { name: "Dairy", description: "Susu dan produk olahan susu" },
  { name: "Sweetener", description: "Gula dan pemanis" },
];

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

  for (const category of categories) {
    await prisma.categories.upsert({
      where: { name: category.name },
      update: { description: category.description },
      create: category,
    });
  }

  console.info(`Seeded ${categories.length} reference categories.`);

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