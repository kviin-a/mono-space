"use client";

import Link from "next/link";
import {
  useEffect,
  useRef,
  useState,
  type FormEvent,
} from "react";
import {
  translateAdminText,
  useAdminLanguage,
} from "@/components/admin-language";

type InventoryItem = {
  id: string;
  sku: string;
  name: string;
  unit: string;
  currentQuantity: string;
  minimumStock: string;
  daysOfCover: string | null;
  status: "OUT_OF_STOCK" | "CRITICAL" | "LOW_STOCK" | "NORMAL";
};

type AssistantSummary = {
  trackedIngredients: number;
  criticalIngredients: number;
  outOfStockIngredients: number;
};

type RecommendationItem = {
  name: string;
  unit: string;
  quantity: string;
  lineTotal: string;
};

type RecommendationGroup = {
  purchaseId: string;
  supplierName: string;
  subtotal: string;
  items: RecommendationItem[];
};

type ChatMessage = {
  id: string;
  role: "user" | "assistant";
  content: string;
  recommendations?: RecommendationGroup[];
};

type Conversation = {
  id: string;
  serverId: string | null;
  title: string;
  messages: ChatMessage[];
};

type AdminAssistantChatProps = {
  generatedAt: string;
  summary: AssistantSummary;
  inventory: InventoryItem[];
};

const noMessages: ChatMessage[] = [];

function createClientId() {
  const cryptoApi = globalThis.crypto;
  if (typeof cryptoApi?.randomUUID === "function") {
    return cryptoApi.randomUUID();
  }

  const bytes = new Uint8Array(16);
  if (typeof cryptoApi?.getRandomValues === "function") {
    cryptoApi.getRandomValues(bytes);
  } else {
    for (let index = 0; index < bytes.length; index += 1) {
      bytes[index] = Math.floor(Math.random() * 256);
    }
  }
  bytes[6] = (bytes[6] & 0x0f) | 0x40;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;

  const hex = Array.from(bytes, (byte) =>
    byte.toString(16).padStart(2, "0"),
  ).join("");
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

const suggestedQuestions = [
  "Which ingredients are below minimum stock?",
  "How much milk did we use this week?",
  "How did sales perform over the last 7 days?",
  "What should I check before placing a purchase order?",
];

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function getApiMessage(payload: unknown, fallback: string) {
  if (
    isRecord(payload) &&
    isRecord(payload.error) &&
    typeof payload.error.message === "string"
  ) {
    return payload.error.message;
  }

  return fallback;
}

function parseRecommendationGroups(value: unknown): RecommendationGroup[] {
  if (!Array.isArray(value)) return [];

  return value.flatMap((group) => {
    if (
      !isRecord(group) ||
      typeof group.purchaseId !== "string" ||
      typeof group.subtotal !== "string" ||
      !isRecord(group.supplier) ||
      typeof group.supplier.name !== "string" ||
      !Array.isArray(group.items)
    ) {
      return [];
    }

    const items = group.items.flatMap((item) => {
      if (
        !isRecord(item) ||
        typeof item.name !== "string" ||
        typeof item.unit !== "string" ||
        typeof item.quantity !== "string" ||
        typeof item.lineTotal !== "string"
      ) {
        return [];
      }

      return [{
        name: item.name,
        unit: item.unit,
        quantity: item.quantity,
        lineTotal: item.lineTotal,
      }];
    });

    return [{
      purchaseId: group.purchaseId,
      supplierName: group.supplier.name,
      subtotal: group.subtotal,
      items,
    }];
  });
}

function formatNumber(value: string, locale: "en" | "id") {
  return new Intl.NumberFormat(locale === "id" ? "id-ID" : "en-US", {
    maximumFractionDigits: 3,
  }).format(Number(value));
}

function formatCurrency(value: string) {
  return new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    maximumFractionDigits: 0,
  }).format(Number(value));
}

function getStatusLabel(
  status: InventoryItem["status"],
  translate: (text: string) => string,
) {
  switch (status) {
    case "OUT_OF_STOCK":
      return translate("Out of stock");
    case "CRITICAL":
      return translate("Critical");
    case "LOW_STOCK":
      return translate("Low");
    case "NORMAL":
      return translate("Normal");
  }
}

function getStatusStyle(status: InventoryItem["status"]) {
  if (status === "OUT_OF_STOCK" || status === "CRITICAL") {
    return "bg-critical-surface text-critical";
  }
  if (status === "LOW_STOCK") {
    return "bg-warning-surface text-warning";
  }
  return "bg-normal-surface text-olive-strong";
}

export function AdminAssistantChat({
  generatedAt,
  summary,
  inventory,
}: AdminAssistantChatProps) {
  const { locale } = useAdminLanguage();
  const translate = (text: string) => translateAdminText(text, locale);
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [activeConversationId, setActiveConversationId] = useState<
    string | null
  >(null);
  const [draft, setDraft] = useState("");
  const [isSending, setIsSending] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [isConfirmingRecommendation, setIsConfirmingRecommendation] =
    useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const abortControllerRef = useRef<AbortController | null>(null);

  const activeConversation =
    conversations.find(
      (conversation) => conversation.id === activeConversationId,
    ) ?? null;
  const messages = activeConversation?.messages ?? noMessages;
  const attentionItems = inventory.filter((item) => item.status !== "NORMAL");
  const visibleInventory = (
    attentionItems.length > 0 ? attentionItems : inventory
  ).slice(0, 8);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [activeConversationId, messages]);

  useEffect(
    () => () => {
      abortControllerRef.current?.abort();
    },
    [],
  );

  function saveConversation(
    id: string,
    title: string,
    nextMessages: ChatMessage[],
    serverId?: string | null,
  ) {
    setConversations((current) => {
      const existing = current.find((conversation) => conversation.id === id);
      const remaining = current.filter((conversation) => conversation.id !== id);
      return [{
        id,
        serverId: serverId !== undefined ? serverId : existing?.serverId ?? null,
        title,
        messages: nextMessages,
      }, ...remaining].slice(0, 12);
    });
  }

  function startMessage(content: string) {
    const current = conversations.find(
      (conversation) => conversation.id === activeConversationId,
    );
    const id = current?.id ?? createClientId();
    const title =
      current?.title ??
      (content.length > 42 ? `${content.slice(0, 39)}...` : content);
    const userMessage: ChatMessage = {
      id: createClientId(),
      role: "user",
      content,
    };
    const baseMessages = current?.messages ?? [];
    const nextMessages = [...baseMessages, userMessage];

    setActiveConversationId(id);
    saveConversation(id, title, nextMessages);
    setErrorMessage(null);
    setStatusMessage(null);
    setIsConfirmingRecommendation(false);

    return {
      id,
      title,
      nextMessages,
      serverConversationId: current?.serverId ?? null,
    };
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    void sendMessage(draft);
  }

  async function sendMessage(content: string) {
    const trimmedContent = content.trim();
    if (!trimmedContent || isSending) return;

    const {
      id,
      title,
      nextMessages,
      serverConversationId: initialServerConversationId,
    } = startMessage(trimmedContent);
    let serverConversationId = initialServerConversationId;
    const controller = new AbortController();
    abortControllerRef.current = controller;
    setDraft("");
    setIsSending(true);

    let assistantReply = "";
    try {
      const response = await fetch("/api/agent/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          conversationId: serverConversationId,
          message: trimmedContent,
        }),
        signal: controller.signal,
      });

      // ID lokal hanya untuk UI. ID server dipakai untuk melanjutkan
      // percakapan yang tersimpan di database.
      const responseConversationId = response.headers.get("X-Conversation-Id");
      if (responseConversationId) {
        serverConversationId = responseConversationId;
        saveConversation(id, title, nextMessages, serverConversationId);
      }

      if (!response.ok) {
        let payload: unknown;
        try {
          payload = await response.json();
        } catch {
          throw new Error(translate("The AI assistant could not answer. Try again."));
        }
        throw new Error(
          getApiMessage(
            payload,
            translate("The AI assistant could not answer. Try again."),
          ),
        );
      }

      if (!response.body) {
        throw new Error(
          translate("Could not read the AI response. Try again."),
        );
      }

      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      try {
        while (true) {
          const { done, value } = await reader.read();
          if (done) break;

          assistantReply += decoder.decode(value, { stream: true });
          saveConversation(id, title, [
            ...nextMessages,
            {
              id: "streaming-response",
              role: "assistant",
              content: assistantReply,
            },
          ], serverConversationId);
        }
        assistantReply += decoder.decode();
      } finally {
        reader.releaseLock();
      }

      const finalReply = assistantReply.trim();
      if (!finalReply) {
        throw new Error(
          translate("The AI assistant could not answer. Try again."),
        );
      }
      saveConversation(id, title, [
        ...nextMessages,
        {
          id: createClientId(),
          role: "assistant",
          content: finalReply,
        },
      ], serverConversationId);
    } catch (error) {
      if (error instanceof Error && error.name === "AbortError") {
        saveConversation(
          id,
          title,
          assistantReply.trim()
            ? [
                ...nextMessages,
                {
                  id: createClientId(),
                  role: "assistant",
                  content: assistantReply.trim(),
                },
              ]
            : nextMessages,
          serverConversationId,
        );
        setStatusMessage(translate("Response stopped. You can try again."));
      } else {
        saveConversation(id, title, nextMessages, serverConversationId);
        setDraft(trimmedContent);
        setErrorMessage(
          error instanceof Error
            ? error.message
            : translate("The AI assistant could not answer. Try again."),
        );
      }
    } finally {
      if (abortControllerRef.current === controller) {
        abortControllerRef.current = null;
      }
      setIsSending(false);
    }
  }

  async function createPurchaseRecommendations() {
    if (isSending) return;

    const content = translate(
      "Analyze current stock and prepare purchase recommendations.",
    );
    const { id, title, nextMessages } = startMessage(content);
    setIsSending(true);

    try {
      const response = await fetch("/api/agent/analyze", {
        method: "POST",
        headers: {
          "Accept-Language": locale === "id" ? "id" : "en",
        },
      });
      let payload: unknown;
      try {
        payload = await response.json();
      } catch {
        throw new Error(translate("Could not read the AI response. Try again."));
      }

      if (!response.ok) {
        throw new Error(
          getApiMessage(
            payload,
            translate("The AI assistant could not answer. Try again."),
          ),
        );
      }

      if (!isRecord(payload) || !isRecord(payload.data)) {
        throw new Error(translate("The AI response was invalid."));
      }

      const data = payload.data;
      const recommendations = parseRecommendationGroups(
        data.recommendations,
      );
      const skippedCount = Array.isArray(data.skipped)
        ? data.skipped.length
        : 0;
      const summaryText =
        typeof data.aiSummary === "string" && data.aiSummary.trim()
          ? data.aiSummary.trim()
          : translate("Stock analysis is complete.");
      const resultText = recommendations.length
        ? `${summaryText}\n\n${translate("Purchase recommendations are waiting for owner approval. No order was placed and stock was not changed.")}`
        : `${summaryText}\n\n${translate("No purchase recommendations could be created.")}${
            skippedCount
              ? ` ${translate("Some ingredients were skipped because supplier or purchase data is incomplete.")}`
              : ""
          }`;

      saveConversation(id, title, [
        ...nextMessages,
        {
          id: createClientId(),
          role: "assistant",
          content: resultText,
          recommendations,
        },
      ]);
    } catch (error) {
      saveConversation(id, title, nextMessages);
      setErrorMessage(
        error instanceof Error
          ? error.message
          : translate("The AI assistant could not answer. Try again."),
      );
    } finally {
      setIsSending(false);
      setIsConfirmingRecommendation(false);
    }
  }

  function startNewQuestion() {
    if (isSending) return;
    setActiveConversationId(null);
    setDraft("");
    setErrorMessage(null);
    setStatusMessage(null);
    setIsConfirmingRecommendation(false);
    inputRef.current?.focus();
  }

  function renderComposer() {
    return (
      <form
        onSubmit={handleSubmit}
        className="flex w-full min-w-0 items-center gap-sm rounded-xl border border-rule bg-white p-1.5 pl-md shadow-sm transition-colors focus-within:border-olive-strong focus-within:ring-1 focus-within:ring-olive-strong"
      >
        <label className="sr-only" htmlFor="admin-assistant-message">
          {translate("Ask anything you need")}
        </label>
        <input
          ref={inputRef}
          id="admin-assistant-message"
          type="text"
          value={draft}
          onChange={(event) => setDraft(event.target.value)}
          maxLength={2000}
          disabled={isSending}
          placeholder={translate("Ask anything you need")}
          className="h-10 min-w-0 flex-1 border-0 bg-transparent p-0 text-body-md text-text placeholder:text-text-muted focus:outline-none focus:ring-0 disabled:opacity-60"
        />
        <button
          type={isSending ? "button" : "submit"}
          onClick={
            isSending
              ? () => abortControllerRef.current?.abort()
              : undefined
          }
          disabled={!isSending && !draft.trim()}
          className={`inline-flex h-10 shrink-0 items-center gap-xs rounded-dialog px-md text-label-md text-white transition-opacity hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-olive-strong disabled:cursor-not-allowed disabled:opacity-50 ${
            isSending ? "bg-critical" : "bg-olive-strong"
          }`}
        >
          {translate(isSending ? "Stop generating" : "Send")}
          {isSending ? (
            <span aria-hidden="true" className="size-2.5 rounded-sm bg-white" />
          ) : (
            <svg
              aria-hidden="true"
              viewBox="0 0 24 24"
              className="size-4"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="M12 19V5m-7 7 7-7 7 7" />
            </svg>
          )}
        </button>
      </form>
    );
  }

  const formattedGeneratedAt = new Intl.DateTimeFormat(
    locale === "id" ? "id-ID" : "en-US",
    { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Jakarta" },
  ).format(new Date(generatedAt));

  return (
    <main className="flex min-h-[calc(100dvh-84px)] flex-col xl:h-[calc(100dvh-84px)] xl:min-h-0">
      <header className="flex shrink-0 items-center justify-between gap-md border-b border-rule bg-white px-md py-md sm:px-xl">
        <div>
          <h2 className="font-title text-section-title text-text">
            {translate("AI Assistant")}
          </h2>
          <p className="mt-xs text-body-sm text-text-muted">
            {translate("Ask about current inventory, usage, sales, and purchases.")}
          </p>
        </div>
        <span className="hidden rounded-control border border-rule bg-background px-sm py-xs text-body-sm text-text-muted sm:inline-flex">
          {translate("Current database snapshot")}
        </span>
      </header>

      <div className="flex min-h-0 flex-1 flex-col xl:flex-row">
        <aside
          aria-label={translate("Conversation history")}
          className="shrink-0 border-b border-rule bg-background p-md xl:w-[200px] xl:border-b-0 xl:border-r"
        >
          <button
            type="button"
            onClick={startNewQuestion}
            disabled={isSending}
            className="flex h-9 w-full items-center gap-xs rounded-control border border-rule bg-white px-sm text-left text-label-md text-text transition-colors hover:bg-beige disabled:cursor-not-allowed disabled:opacity-50"
          >
            <span aria-hidden="true" className="text-lg leading-none">+</span>
            {translate("New question")}
          </button>
          <div className="mt-md">
            <h3 className="px-xs text-label-md text-text-muted">
              {translate("Recent")}
            </h3>
            {conversations.length ? (
              <ul className="mt-xs flex gap-xs overflow-x-auto pb-xs xl:flex-col xl:overflow-visible">
                {conversations.map((conversation) => (
                  <li key={conversation.id} className="shrink-0 xl:shrink">
                    <button
                      type="button"
                      aria-current={
                        conversation.id === activeConversationId
                          ? "page"
                          : undefined
                      }
                      disabled={isSending}
                      onClick={() => {
                        setActiveConversationId(conversation.id);
                        setErrorMessage(null);
                        setStatusMessage(null);
                        setIsConfirmingRecommendation(false);
                      }}
                      className={`w-full max-w-[240px] rounded-control px-sm py-xs text-left text-body-sm transition-colors xl:max-w-none ${
                        conversation.id === activeConversationId
                          ? "bg-beige text-text"
                          : "text-text-muted hover:bg-beige/60 hover:text-text"
                      }`}
                    >
                      <span className="block truncate">{conversation.title}</span>
                      <span className="mt-xs block font-mono text-mono-sm text-text-muted">
                        {conversation.messages.length} {translate("messages")}
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="px-xs py-sm text-body-sm text-text-muted">
                {translate("No questions in this session yet.")}
              </p>
            )}
          </div>
        </aside>

        <section className="flex min-h-[480px] min-w-0 flex-1 flex-col bg-background xl:min-h-0">
          <div
            role="log"
            aria-label={translate("Chat messages")}
            aria-live="polite"
            className="flex min-h-0 flex-1 flex-col gap-md overflow-y-auto px-md py-lg sm:px-lg"
          >
            {messages.length === 0 ? (
              <div className="flex flex-1 flex-col items-center justify-center gap-lg py-xl text-center">
                <div className="flex max-w-[520px] flex-col items-center gap-sm">
                  <span className="mb-xs flex size-14 items-center justify-center rounded-panel border border-rule bg-white text-olive-strong shadow-sm">
                    <svg
                      aria-hidden="true"
                      viewBox="0 0 24 24"
                      className="size-7"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="1.7"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    >
                      <path d="M4 5h16v12H9l-5 4z" />
                      <path d="M8 9h8M8 13h5" />
                    </svg>
                  </span>
                  <h3 className="font-title text-page-title tracking-tight text-text">
                    {translate("How can I help you today?")}
                  </h3>
                  <p className="text-body-md text-text-muted">
                    {translate(
                      "Ask about stock levels, ingredient usage, sales, and open purchases.",
                    )}
                  </p>
                </div>
                <div className="flex w-full max-w-[640px] flex-col items-center gap-md">
                  {renderComposer()}
                  <div className="flex flex-wrap items-center justify-center gap-xs">
                    {suggestedQuestions.map((question) => (
                      <button
                        key={question}
                        type="button"
                        disabled={isSending}
                        onClick={() => void sendMessage(translate(question))}
                        className="rounded-dialog border border-rule bg-white px-sm py-xs text-body-sm text-text transition-colors hover:bg-beige disabled:cursor-not-allowed disabled:opacity-50"
                      >
                        {translate(question)}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            ) : (
              <>
                {messages.map((message) => (
                  <div
                    key={message.id}
                    className={`flex ${
                      message.role === "user"
                        ? "justify-end"
                        : "justify-start"
                    }`}
                  >
                    <article
                      className={`max-w-[90%] rounded-xl px-md py-sm sm:max-w-[82%] ${
                        message.role === "user"
                          ? "bg-beige text-text"
                          : "border border-rule bg-white text-text"
                      }`}
                    >
                      <p className="mb-1 text-body-sm font-semibold text-text-muted">
                        {translate(
                          message.role === "user" ? "You" : "Mono Space AI",
                        )}
                      </p>
                      {message.content ? (
                        <p className="whitespace-pre-wrap text-body-md">
                          {message.content}
                        </p>
                      ) : (
                        <p role="status" className="text-body-sm text-text-muted">
                          {translate("Thinking...")}
                        </p>
                      )}
                      {message.recommendations?.map((group) => (
                        <section
                          key={group.purchaseId}
                          className="mt-md rounded-panel border border-rule bg-background p-sm"
                        >
                          <div className="flex flex-wrap items-baseline justify-between gap-xs">
                            <h4 className="text-label-md text-text">
                              {group.supplierName}
                            </h4>
                            <span className="font-mono text-mono-sm text-text">
                              {formatCurrency(group.subtotal)}
                            </span>
                          </div>
                          <ul className="mt-xs divide-y divide-rule">
                            {group.items.map((item) => (
                              <li
                                key={`${group.purchaseId}-${item.name}`}
                                className="flex items-center justify-between gap-sm py-xs text-body-sm"
                              >
                                <span>{item.name}</span>
                                <span className="shrink-0 font-mono text-mono-sm">
                                  {formatNumber(item.quantity, locale)} {item.unit}
                                </span>
                              </li>
                            ))}
                          </ul>
                          <Link
                            href="/purchases"
                            className="mt-sm inline-flex text-label-md text-olive-strong hover:underline"
                          >
                            {translate("Review pending purchase")}
                          </Link>
                        </section>
                      ))}
                    </article>
                  </div>
                ))}
                {isSending && messages[messages.length - 1]?.role === "user" && (
                  <div className="flex justify-start">
                    <div
                      role="status"
                      className="inline-flex items-center gap-sm rounded-xl border border-rule bg-white px-md py-sm text-body-sm text-text-muted"
                    >
                      <span
                        aria-hidden="true"
                        className="size-2 animate-pulse rounded-full bg-olive-strong"
                      />
                      {translate("AI is replying...")}
                    </div>
                  </div>
                )}
                {statusMessage && (
                  <p role="status" className="text-body-sm text-text-muted">
                    {statusMessage}
                  </p>
                )}
                {errorMessage && (
                  <p role="alert" className="text-body-sm text-critical">
                    {errorMessage}
                  </p>
                )}
                <div ref={messagesEndRef} />
              </>
            )}
          </div>

          {messages.length > 0 && (
            <div className="shrink-0 border-t border-rule bg-background px-md py-md sm:px-lg">
              <div className="mb-sm flex flex-wrap gap-xs">
                {suggestedQuestions.slice(0, 3).map((question) => (
                  <button
                    key={question}
                    type="button"
                    disabled={isSending}
                    onClick={() => void sendMessage(translate(question))}
                    className="rounded-dialog border border-rule bg-white px-sm py-xs text-body-sm text-text transition-colors hover:bg-beige disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    {translate(question)}
                  </button>
                ))}
              </div>
              {renderComposer()}
              <p className="mt-sm text-body-sm text-text-muted">
                {translate(
                  "Answers use a database snapshot. The assistant will not change stock or place orders through chat.",
                )}
              </p>
            </div>
          )}
        </section>

        <aside
          aria-label={translate("Data used")}
          className="shrink-0 border-t border-rule bg-white p-md xl:w-[320px] xl:overflow-y-auto xl:border-l xl:border-t-0"
        >
          <div className="flex items-baseline justify-between gap-sm border-b border-rule pb-sm">
            <h3 className="font-title text-section-title text-text">
              {translate("Data used")}
            </h3>
            <span className="font-mono text-mono-sm text-text-muted">
              {inventory.length} {translate("ingredients")}
            </span>
          </div>

          <div className="mt-md grid grid-cols-3 gap-xs">
            <div className="rounded-control bg-background p-sm">
              <span className="block text-body-sm text-text-muted">
                {translate("Stock needs attention")}
              </span>
              <span className="mt-xs block font-mono text-mono-md text-text">
                {attentionItems.length}
              </span>
            </div>
            <div className="rounded-control bg-critical-surface p-sm">
              <span className="block text-body-sm text-critical">
                {translate("Critical")}
              </span>
              <span className="mt-xs block font-mono text-mono-md text-critical">
                {summary.criticalIngredients}
              </span>
            </div>
            <div className="rounded-control bg-warning-surface p-sm">
              <span className="block text-body-sm text-warning">
                {translate("Out of stock")}
              </span>
              <span className="mt-xs block font-mono text-mono-md text-warning">
                {summary.outOfStockIngredients}
              </span>
            </div>
          </div>

          <div className="mt-md flex items-baseline justify-between gap-sm">
            <h4 className="text-label-md text-text">
              {translate("Inventory snapshot")}
            </h4>
            <Link
              href="/inventory"
              className="text-body-sm text-olive-strong hover:underline"
            >
              {translate("View inventory")}
            </Link>
          </div>

          {visibleInventory.length ? (
            <ul className="mt-xs divide-y divide-rule border-b border-rule">
              {visibleInventory.map((item) => (
                <li key={item.id} className="py-sm">
                  <div className="flex items-center justify-between gap-sm">
                    <Link
                      href={`/ingredients/${item.sku}`}
                      className="min-w-0 truncate text-body-md text-text hover:text-olive-strong hover:underline"
                    >
                      {item.name}
                    </Link>
                    <span
                      className={`shrink-0 rounded-control px-xs py-xs text-label-md ${getStatusStyle(item.status)}`}
                    >
                      {getStatusLabel(item.status, translate)}
                    </span>
                  </div>
                  <div className="mt-xs flex flex-wrap items-center justify-between gap-xs font-mono text-mono-sm text-text-muted">
                    <span>
                      {formatNumber(item.currentQuantity, locale)} {item.unit}
                      {" / "}
                      {translate("min")}{" "}
                      {formatNumber(item.minimumStock, locale)} {item.unit}
                    </span>
                    <span>
                      {item.daysOfCover
                        ? `${formatNumber(item.daysOfCover, locale)} ${translate("days")}`
                        : translate("No usage data")}
                    </span>
                  </div>
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-sm rounded-panel border border-rule bg-background p-md text-center text-body-sm text-text-muted">
              {translate("No ingredients have been recorded.")}
            </p>
          )}

          {attentionItems.length > visibleInventory.length && (
            <p className="mt-xs text-right text-body-sm text-text-muted">
              +{attentionItems.length - visibleInventory.length}{" "}
              {translate("more ingredients need attention")}
            </p>
          )}

          <section className="mt-lg rounded-panel border border-rule bg-background p-md">
            <h4 className="text-label-md text-text">
              {translate("Prepare purchase recommendations")}
            </h4>
            <p className="mt-xs text-body-sm text-text-muted">
              {translate(
                "Creates pending recommendations for owner approval. It does not place an order or change stock.",
              )}
            </p>
            <p className="mt-xs text-body-sm text-text-muted">
              {translate(
                "To create recommendations, ingredients need a minimum stock level and an active default supplier.",
              )}
            </p>
            {isConfirmingRecommendation ? (
              <div className="mt-sm flex flex-wrap gap-xs">
                <button
                  type="button"
                  disabled={isSending}
                  onClick={() => void createPurchaseRecommendations()}
                  className="rounded-control bg-olive-strong px-sm py-xs text-label-md text-white hover:opacity-90 disabled:opacity-50"
                >
                  {translate("Continue")}
                </button>
                <button
                  type="button"
                  disabled={isSending}
                  onClick={() => setIsConfirmingRecommendation(false)}
                  className="rounded-control border border-rule bg-white px-sm py-xs text-label-md text-text hover:bg-beige disabled:opacity-50"
                >
                  {translate("Cancel")}
                </button>
              </div>
            ) : (
              <button
                type="button"
                disabled={isSending}
                onClick={() => setIsConfirmingRecommendation(true)}
                className="mt-sm w-full rounded-control bg-olive-strong px-sm py-sm text-label-md text-white transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {translate("Analyze stock")}
              </button>
            )}
          </section>

          <p className="mt-md text-body-sm text-text-muted">
            {translate("Snapshot updated")}: {formattedGeneratedAt}{" "}
            ({translate("Asia/Jakarta")})
          </p>
        </aside>
      </div>
    </main>
  );
}
