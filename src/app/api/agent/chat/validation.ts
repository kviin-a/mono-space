
export type ChatRequest = {
  conversationId: string | null;
  message: string;
};

export type ChatMessage = {
  role: "user" | "assistant";
  content: string;
};

type ParseResult<T> =
  | { value: T }
  | { error: string };

const maxUserMessageLength = 2000;
const maxAssistantMessageLength = 12000;
const maxMessages = 12;
const maxConversationLength = 24000;

function isRecord(
  value: unknown,
): value is Record<string, unknown> {
  return (
    typeof value === "object" &&
    value !== null &&
    !Array.isArray(value)
  );
}

// Parser baru: khusus AI Agent internal.
// Browser hanya mengirim satu pesan baru dan ID percakapan.
export function parseChatRequest(
  value: unknown,
): ParseResult<ChatRequest> {
  if (!isRecord(value)) {
    return { error: "Body harus berupa object" };
  }

  const allowedKeys = ["conversationId", "message"];

  if (
    Object.keys(value).some(
      (key) => !allowedKeys.includes(key),
    )
  ) {
    return {
      error:
        "Body hanya boleh berisi conversationId dan message",
    };
  }

  const conversationId = value.conversationId;

  if (
    conversationId !== undefined &&
    conversationId !== null &&
    (
      typeof conversationId !== "string" ||
      !/^[1-9]\d*$/.test(conversationId)
    )
  ) {
    return { error: "conversationId tidak valid" };
  }

  if (typeof value.message !== "string") {
    return { error: "message harus berupa string" };
  }

  const message = value.message.trim();

  if (
    message.length === 0 ||
    message.length > maxUserMessageLength
  ) {
    return {
      error: `Pesan harus berisi 1 sampai ${maxUserMessageLength} karakter`,
    };
  }

  return {
    value: {
      conversationId:
        typeof conversationId === "string"
          ? conversationId
          : null,
      message,
    },
  };
}

// Parser kompatibilitas: tetap dipakai chatbot pelanggan.
export function parseChatMessages(
  value: unknown,
): ParseResult<ChatMessage[]> {
  if (
    !Array.isArray(value) ||
    value.length === 0 ||
    value.length > maxMessages
  ) {
    return {
      error: `messages harus berisi 1 sampai ${maxMessages} pesan`,
    };
  }

  const messages: ChatMessage[] = [];
  let conversationLength = 0;

  for (const rawMessage of value) {
    if (!isRecord(rawMessage)) {
      return { error: "Setiap pesan harus berupa object" };
    }

    if (
      Object.keys(rawMessage).some(
        (key) => !["role", "content"].includes(key),
      )
    ) {
      return {
        error: "Pesan hanya boleh berisi role dan content",
      };
    }

    if (
      (rawMessage.role !== "user" &&
        rawMessage.role !== "assistant") ||
      typeof rawMessage.content !== "string"
    ) {
      return {
        error: "role atau content pesan tidak valid",
      };
    }

    const content = rawMessage.content.trim();

    const maxLength =
      rawMessage.role === "user"
        ? maxUserMessageLength
        : maxAssistantMessageLength;

    if (
      content.length === 0 ||
      content.length > maxLength
    ) {
      return {
        error:
          rawMessage.role === "user"
            ? `Pesan user harus berisi 1 sampai ${maxUserMessageLength} karakter`
            : `Pesan assistant harus berisi 1 sampai ${maxAssistantMessageLength} karakter`,
      };
    }

    conversationLength += content.length;

    if (conversationLength > maxConversationLength) {
      return {
        error: "Total percakapan terlalu panjang",
      };
    }

    messages.push({
      role: rawMessage.role,
      content,
    });
  }

  if (messages[messages.length - 1]?.role !== "user") {
    return {
      error: "Pesan terakhir harus berasal dari user",
    };
  }

  return { value: messages };
}
