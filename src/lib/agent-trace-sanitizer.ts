import { Prisma } from "@prisma/client";

const maxTextLength = 4_000;
const maxJsonLength = 8_000;

const secretKeyPattern =
  /(password|passwd|secret|api.?key|authorization|cookie|session.?token|access.?token|refresh.?token|credential|database.?url|token)/i;

const secretPattern =
  /\bAIza[0-9A-Za-z_-]{20,}\b/g;

function redactText(value: string) {
  return value
    .replace(secretPattern, "[REDACTED_API_KEY]")
    .replace(/([?&]key=)[^&\s]+/gi, "$1[REDACTED]")
    .replace(/\b(Bearer\s+)\S+/gi, "$1[REDACTED]")
    .replace(/\b(mysql|mariadb):\/\/[^@\s]+@/gi, "$1://[REDACTED]@")
    .replace(/\b(session[_-]?token|access[_-]?token|refresh[_-]?token)\s*[:=]\s*[^\s,;]+/gi, "$1=[REDACTED]")
    .replace(/\b(password|passwd|secret|api.?key|authorization|cookie|credential|database.?url|token)\s*[:=]\s*[^\s,;]+/gi, "$1=[REDACTED]")
    .replace(/[\r\n]+/g, " ")
    .slice(0, maxTextLength);
}

export function sanitizeAgentTraceText(value: string) {
  return redactText(value);
}

export function sanitizeAgentTraceInput(value: unknown): Prisma.InputJsonValue {
  const sanitized = sanitizeValue(value);
  const normalized =
    sanitized === null ? { value: null } : sanitized;
  const serialized = JSON.stringify(sanitized);

  if (serialized.length <= maxJsonLength) {
    return normalized as Prisma.InputJsonValue;
  }

  return {
    truncated: true,
    preview: serialized.slice(0, maxJsonLength),
  } as Prisma.InputJsonValue;
}

function sanitizeValue(value: unknown, key = ""): unknown {
  if (secretKeyPattern.test(key)) {
    return "[REDACTED]";
  }

  if (typeof value === "string") {
    return redactText(value);
  }

  if (typeof value === "number" || typeof value === "boolean") {
    return value;
  }

  if (value === null || value === undefined) {
    return value ?? { value: null };
  }

  if (Array.isArray(value)) {
    return value.map((item) => sanitizeValue(item));
  }

  if (value instanceof Date) {
    return value.toISOString();
  }

  if (typeof value === "object") {
    const result: Record<string, unknown> = {};
    for (const [childKey, childValue] of Object.entries(value)) {
      result[childKey] = sanitizeValue(childValue, childKey);
    }
    return result;
  }

  return String(value);
}

export function safeAgentPersistenceError(error: unknown) {
  if (!(error instanceof Error)) {
    return "Unknown persistence error";
  }

  return redactText(error.message);
}
