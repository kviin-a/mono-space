import "dotenv/config";
import { google } from "@ai-sdk/google";
import { generateText } from "ai";
import { createInterface } from "node:readline";
import { stdin, stdout } from "node:process";
import { Writable } from "node:stream";
import { runTerminalAgent } from "../src/agents/terminal-agent";
import {
  classifyTerminalRequest,
  formatStockRecommendationPreview,
  formatStockSnapshot,
} from "../src/agents/terminal-request";
import {
  analyzeStockAndCreateRecommendations,
  getStockRecommendationPreview,
  getStockSnapshot,
  StockRecommendationPreviewChangedError,
} from "../src/agents/stock-monitor.agent";
import {
  isActiveOwnerAccount,
  isPendingPurchaseConfirmation,
  pendingPurchaseConfirmationPhrase,
} from "../src/agents/terminal-confirmation";
import { prisma } from "../src/lib/prisma";
import { verifyPassword } from "../src/lib/password";

function askLine(prompt: string) {
  return new Promise<string>((resolve) => {
    const lineInput = createInterface({ input: stdin, output: stdout });
    lineInput.question(prompt, (answer) => {
      lineInput.close();
      resolve(answer);
    });
  });
}

async function askHiddenLine(prompt: string) {
  if (!stdin.isTTY) {
    throw new Error("Login owner memerlukan terminal interaktif.");
  }

  const mutedOutput = new Writable({
    write(_chunk, _encoding, callback) {
      callback();
    },
  });
  const secretInput = createInterface({
    input: stdin,
    output: mutedOutput,
    terminal: true,
  });

  try {
    stdout.write(prompt);
    return await new Promise<string>((resolve) => {
      secretInput.question("", resolve);
    });
  } finally {
    secretInput.close();
    stdout.write("\n");
  }
}

async function runPendingPurchaseConfirmation() {
  const email = (await askLine("Email owner: ")).trim().toLowerCase();
  const password = await askHiddenLine("Password owner (tidak ditampilkan): ");
  const owner = await prisma.users.findUnique({
    where: { email },
    select: {
      id: true,
      role: true,
      is_active: true,
      password_hash: true,
    },
  });
  const passwordMatches = owner
    ? await verifyPassword(password, owner.password_hash)
    : false;

  if (!owner || !isActiveOwnerAccount(owner) || !passwordMatches) {
    throw new Error("Login owner gagal atau akun bukan owner aktif.");
  }

  stdout.write("Login owner berhasil.\nMembaca preview terbaru...\n");
  const preview = await getStockRecommendationPreview();
  stdout.write(`${formatStockRecommendationPreview(preview)}\n`);

  if (preview.recommendations.length === 0) {
    stdout.write("Tidak ada pembelian yang perlu dibuat.\n");
    return;
  }

  const confirmation = await askLine(
    `Ketik "${pendingPurchaseConfirmationPhrase}" untuk membuat pending approval: `,
  );
  if (!isPendingPurchaseConfirmation(confirmation)) {
    stdout.write("Dibatalkan; tidak ada pembelian yang dibuat.\n");
    return;
  }

  let result;
  try {
    result = await analyzeStockAndCreateRecommendations(owner.id, preview);
  } catch (error) {
    if (error instanceof StockRecommendationPreviewChangedError) {
      stdout.write(`${error.message} Tidak ada pembelian yang dibuat.\n`);
      return;
    }
    throw error;
  }

  stdout.write("Rekomendasi dibuat dan menunggu persetujuan owner:\n");
  for (const recommendation of result.recommendations) {
    stdout.write(
      `- Pembelian ${recommendation.purchaseId}: ${recommendation.supplier.name}, ` +
        `total ${recommendation.subtotal}, status ${recommendation.status}.\n`,
    );
  }
}

async function main() {
  if (process.argv[2] === "--create-pending") {
    await runPendingPurchaseConfirmation();
    return;
  }

  if (!process.env.GOOGLE_GENERATIVE_AI_API_KEY?.trim()) {
    throw new Error(
      "GOOGLE_GENERATIVE_AI_API_KEY belum tersedia. Isi di .env lokal.",
    );
  }

  const modelId = process.env.GEMINI_MODEL?.trim() || "gemini-helium";
  const input = createInterface({ input: stdin, crlfDelay: Infinity });
  try {
    await runTerminalAgent(
      input,
      (text) => stdout.write(text),
      async (messages) => {
        const prompt = messages[messages.length - 1]?.content ?? "";
        const requestKind = classifyTerminalRequest(prompt);

        if (requestKind === "restock-preview") {
          stdout.write("Menghitung preview restock dari data database...\n");
          const preview = await getStockRecommendationPreview();
          return formatStockRecommendationPreview(preview);
        }

        if (requestKind === "stock-snapshot") {
          stdout.write("Membaca snapshot stok dari database...\n");
          const snapshot = await getStockSnapshot();
          return formatStockSnapshot(snapshot);
        }

        const result = await generateText({
          model: google(modelId),
          instructions:
            "Kamu adalah asisten MONO_SPACE dalam tahap uji terminal. " +
            "Jawab dengan jelas dan ramah dalam Bahasa Indonesia. " +
            "Kamu tidak terhubung ke database inventori dan tidak dapat " +
            "melakukan aksi atau mengubah data.",
          messages,
          onStepStart: () => {
            stdout.write("Mengirim prompt ke Gemini...\n");
          },
          abortSignal: AbortSignal.timeout(90_000),
          maxOutputTokens: 512,
          temperature: 0.6,
        });
        return result.text;
      },
    );
  } finally {
    input.close();
  }
}

main().catch((error: unknown) => {
  console.error(
    "Agent terminal gagal:",
    error instanceof Error ? error.message : error,
  );
  process.exitCode = 1;
});
