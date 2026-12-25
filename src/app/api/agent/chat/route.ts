import { google } from "@ai-sdk/google";
import { generateText } from "ai";
import { requireAuthenticatedUser } from "@/lib/auth";
import {
  getGeminiErrorResponse,
  getSafeGeminiErrorMessage,
} from "@/lib/gemini-error";
import { parseChatMessages } from "./validation";

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function errorResponse(status: number, code: string, message: string) {
  return Response.json(
    { success: false, error: { code, message } },
    { status },
  );
}

export async function POST(request: Request) {
  const auth = await requireAuthenticatedUser(request);
  if ("response" in auth) return auth.response;

  if (!process.env.GOOGLE_GENERATIVE_AI_API_KEY?.trim()) {
    return errorResponse(
      503,
      "AI_NOT_CONFIGURED",
      "Konfigurasi Gemini belum tersedia di server",
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return errorResponse(400, "INVALID_JSON", "Body harus berupa JSON valid");
  }

  if (
    !isRecord(body) ||
    Object.keys(body).some((key) => key !== "messages")
  ) {
    return errorResponse(
      400,
      "VALIDATION_ERROR",
      "Body hanya boleh berisi messages",
    );
  }

  const parsed = parseChatMessages(body.messages);
  if ("error" in parsed) {
    return errorResponse(400, "VALIDATION_ERROR", parsed.error);
  }

  const modelId = process.env.GEMINI_MODEL?.trim() || "gemini-helium";

  try {
    const result = await generateText({
      model: google(modelId),
      instructions:
        "Kamu adalah chatbot pengujian Gemini untuk MONO_SPACE. " +
        "Jawab dalam Bahasa Indonesia dengan jelas dan ramah. " +
        "Kamu tidak terhubung ke database atau data stok langsung, jadi " +
        "jangan mengaku mengetahui data inventori aktual atau melakukan aksi.",
      messages: parsed.value,
      maxOutputTokens: 512,
      temperature: 0.6,
    });

    const reply = result.text.trim();
    if (!reply) {
      throw new Error("Gemini returned an empty chat reply");
    }

    return Response.json({
      success: true,
      data: { message: reply, model: modelId },
      message: "Balasan Gemini berhasil dibuat",
    });
  } catch (error) {
    const failure = getGeminiErrorResponse(error);
    console.error("POST /api/agent/chat failed:", {
      errorName: error instanceof Error ? error.name : typeof error,
      detail: getSafeGeminiErrorMessage(error),
      code: failure.code,
      status: failure.status,
    });

    return errorResponse(failure.status, failure.code, failure.message);
  }
}
