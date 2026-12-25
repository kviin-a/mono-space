import { APICallError, RetryError } from "ai";

export function getSafeGeminiErrorMessage(error: unknown) {
  if (!(error instanceof Error)) {
    return "Unknown error";
  }

  return error.message
    .replace(/\bAIza[0-9A-Za-z_-]{20,}\b/g, "[REDACTED_API_KEY]")
    .replace(/([?&]key=)[^&\s]+/gi, "$1[REDACTED]")
    .replace(/\b(Bearer\s+)\S+/gi, "$1[REDACTED]")
    .replace(/\b(mysql|mariadb):\/\/[^@\s]+@/gi, "$1://[REDACTED]@")
    .replace(/[\r\n]+/g, " ")
    .slice(0, 240);
}

export function getGeminiErrorResponse(error: unknown) {
  let providerError: unknown = error;
  while (RetryError.isInstance(providerError)) {
    providerError = providerError.lastError;
  }

  if (!APICallError.isInstance(providerError)) {
    return {
      status: 502,
      code: "AI_PROVIDER_ERROR",
      message: "Gemini gagal menyelesaikan analisis stok",
    };
  }

  if (providerError.statusCode === 429) {
    const retryAfter = Object.entries(providerError.responseHeaders ?? {}).find(
      ([name]) => name.toLowerCase() === "retry-after",
    )?.[1];

    return {
      status: 429,
      code: "AI_RATE_LIMITED",
      message:
        "Kuota Gemini terlampaui. Tunggu hingga kuota pulih atau periksa batas di Google AI Studio.",
      retryAfter,
    };
  }

  if (providerError.statusCode === 401 || providerError.statusCode === 403) {
    return {
      status: 503,
      code: "AI_PROVIDER_AUTH_ERROR",
      message: "Gemini menolak kredensial server. Periksa konfigurasi API key.",
    };
  }

  return {
    status: 502,
    code: "AI_PROVIDER_ERROR",
    message: "Gemini gagal menyelesaikan analisis stok",
  };
}
