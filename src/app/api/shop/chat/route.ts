import { google } from "@ai-sdk/google";
import {
  createTextStreamResponse,
  streamText,
  toTextStream,
} from "ai";
import { parseChatMessages } from "@/app/api/agent/chat/validation";
import { formatRupiah, shopProducts } from "@/lib/shop-data";
import {
  getGeminiErrorResponse,
  getSafeGeminiErrorMessage,
} from "@/lib/gemini-error";

type Locale = "en" | "id";

type RateLimitEntry = {
  count: number;
  resetAt: number;
};

const rateLimitWindowMs = 60_000;
const maxRequestsPerWindow = 10;
const requestsByAddress = new Map<string, RateLimitEntry>();

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function errorResponse(
  status: number,
  code: string,
  message: string,
  headers?: HeadersInit,
) {
  return Response.json(
    { success: false, error: { code, message } },
    { status, headers },
  );
}

function isSameOriginRequest(request: Request) {
  const origin = request.headers.get("origin");
  if (!origin) return false;

  try {
    return new URL(origin).origin === new URL(request.url).origin;
  } catch {
    return false;
  }
}

function consumeRateLimit(request: Request) {
  const address =
    request.headers.get("x-real-ip")?.trim() ||
    request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    "unknown";
  const now = Date.now();
  const current = requestsByAddress.get(address);

  if (!current || current.resetAt <= now) {
    if (requestsByAddress.size >= 5000) {
      for (const [key, entry] of requestsByAddress) {
        if (entry.resetAt <= now) requestsByAddress.delete(key);
      }
      if (requestsByAddress.size >= 5000) {
        const oldestAddress = requestsByAddress.keys().next().value;
        if (oldestAddress !== undefined) requestsByAddress.delete(oldestAddress);
      }
    }

    requestsByAddress.set(address, {
      count: 1,
      resetAt: now + rateLimitWindowMs,
    });
    return 0;
  }

  if (current.count >= maxRequestsPerWindow) {
    return Math.max(1, Math.ceil((current.resetAt - now) / 1000));
  }

  current.count += 1;
  return 0;
}

function getInstructions(locale: Locale) {
  const menu = shopProducts
    .map(
      (product) =>
        `- ${product.name} (${product.category}), ${formatRupiah(product.price)}: ${product.description} Catalog listing: ${product.available ? "available" : "sold out"}.`,
    )
    .join("\n");
  const language =
    locale === "id"
      ? "Jawab dalam Bahasa Indonesia yang alami, ramah, dan ringkas."
      : "Reply in natural, friendly, concise English.";

  return (
    "You are the customer-facing Mono Space Cafe menu assistant. " +
    `${language} ` +
    "Help visitors understand the menu and suggest drinks or food based on their preferences. " +
    "Use only the static catalog below for menu names, descriptions, prices, and listed availability. " +
    "This catalog is not live inventory: never claim to know current stock, accept or place an order, or reserve an item. " +
    "If asked about live stock, ordering, or anything not in the catalog, be transparent and direct them to the cafe. " +
    "Do not ask for or repeat sensitive personal information. Keep each reply under 1800 characters.\n\n" +
    `Static menu catalog:\n${menu}`
  );
}

function getProviderErrorMessage(code: string, locale: Locale) {
  if (code === "AI_RATE_LIMITED") {
    return locale === "id"
      ? "Kuota AI sedang penuh. Coba lagi beberapa saat."
      : "The AI quota is currently full. Please try again shortly.";
  }
  if (code === "AI_PROVIDER_AUTH_ERROR") {
    return locale === "id"
      ? "Asisten AI belum dikonfigurasi dengan benar. Hubungi admin."
      : "The AI assistant is not configured correctly. Please contact the cafe.";
  }
  return locale === "id"
    ? "Asisten AI sedang mengalami kendala. Coba lagi."
    : "The AI assistant is having trouble. Please try again.";
}

export async function POST(request: Request) {
  if (!isSameOriginRequest(request)) {
    return errorResponse(
      403,
      "FORBIDDEN_ORIGIN",
      "Permintaan tidak diizinkan",
    );
  }

  const contentLength = Number(request.headers.get("content-length"));
  if (Number.isFinite(contentLength) && contentLength > 40_000) {
    return errorResponse(413, "REQUEST_TOO_LARGE", "Pesan terlalu besar");
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return errorResponse(400, "INVALID_JSON", "Body harus berupa JSON valid");
  }

  const locale: Locale =
    isRecord(body) && body.locale === "id" ? "id" : "en";
  if (
    !isRecord(body) ||
    Object.keys(body).some((key) => !["messages", "locale"].includes(key)) ||
    (body.locale !== "id" && body.locale !== "en")
  ) {
    return errorResponse(
      400,
      "VALIDATION_ERROR",
      locale === "id" ? "Permintaan chat tidak valid" : "Invalid chat request",
    );
  }

  const parsed = parseChatMessages(body.messages);
  if ("error" in parsed) {
    return errorResponse(
      400,
      "VALIDATION_ERROR",
      locale === "id" ? parsed.error : "The chat messages are invalid.",
    );
  }

  if (!process.env.GOOGLE_GENERATIVE_AI_API_KEY?.trim()) {
    return errorResponse(
      503,
      "AI_NOT_CONFIGURED",
      locale === "id"
        ? "Konfigurasi Gemini belum tersedia di server."
        : "The AI assistant is not configured on the server.",
    );
  }

  const retryAfter = consumeRateLimit(request);
  if (retryAfter > 0) {
    return errorResponse(
      429,
      "CHAT_RATE_LIMITED",
      locale === "id"
        ? "Terlalu banyak pesan. Coba lagi sebentar."
        : "Too many messages. Please try again shortly.",
      { "Retry-After": String(retryAfter) },
    );
  }

  const modelId = process.env.GEMINI_MODEL?.trim() || "gemini-helium";

  try {
    const result = streamText({
      model: google(modelId),
      instructions: getInstructions(locale),
      messages: parsed.value,
      maxOutputTokens: 256,
      temperature: 0.6,
      abortSignal: request.signal,
      onError: ({ error }) => {
        const failure = getGeminiErrorResponse(error);
        console.error("POST /api/shop/chat stream failed:", {
          errorName: error instanceof Error ? error.name : typeof error,
          detail: getSafeGeminiErrorMessage(error),
          code: failure.code,
          status: failure.status,
        });
      },
    });

    return createTextStreamResponse({
      stream: toTextStream({ stream: result.stream }),
      headers: {
        "Cache-Control": "no-cache, no-transform",
        "X-Accel-Buffering": "no",
      },
    });
  } catch (error) {
    const failure = getGeminiErrorResponse(error);
    console.error("POST /api/shop/chat failed:", {
      errorName: error instanceof Error ? error.name : typeof error,
      detail: getSafeGeminiErrorMessage(error),
      code: failure.code,
      status: failure.status,
    });

    return errorResponse(
      failure.status,
      failure.code,
      getProviderErrorMessage(failure.code, locale),
      failure.retryAfter ? { "Retry-After": failure.retryAfter } : undefined,
    );
  }
}
