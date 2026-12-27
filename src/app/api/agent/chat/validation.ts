export type ChatMessage = {
  role: "user" | "assistant";
  content: string;
};

type ParseResult<T> = { value: T } | { error: string };

const maxMessages = 12;
const maxUserMessageLength = 2000;
const maxAssistantMessageLength = 12000;
const maxConversationLength = 24000;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export function parseChatMessages(value: unknown): ParseResult<ChatMessage[]> {
  if (!Array.isArray(value) || value.length === 0 || value.length > maxMessages) {
    return { error: `messages harus berisi 1 sampai ${maxMessages} pesan` };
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
      return { error: "Pesan hanya boleh berisi role dan content" };
    }

    if (
      (rawMessage.role !== "user" && rawMessage.role !== "assistant") ||
      typeof rawMessage.content !== "string"
    ) {
      return { error: "role atau content pesan tidak valid" };
    }

    const content = rawMessage.content.trim();

    const maxLength =
      rawMessage.role === "user"
        ? maxUserMessageLength
        : maxAssistantMessageLength;

    if (content.length === 0 || content.length > maxLength) {
      return {
        error:
          rawMessage.role === "user"
            ? `Pesan user harus berisi 1 sampai ${maxUserMessageLength} karakter`
            : `Pesan assistant harus berisi 1 sampai ${maxAssistantMessageLength} karakter`,
      };
    }

    conversationLength += content.length;

    if (conversationLength > maxConversationLength) {
      return { error: "Total percakapan terlalu panjang" };
    }

    messages.push({
      role: rawMessage.role,
      content,
    });

    conversationLength += content.length;
    if (conversationLength > maxConversationLength) {
      return { error: "Total percakapan terlalu panjang" };
    }

    messages.push({ role: rawMessage.role, content });
  }

  if (messages[messages.length - 1]?.role !== "user") {
    return { error: "Pesan terakhir harus berasal dari user" };
  }

  return { value: messages };
}
