
import { prisma } from "@/lib/prisma";

const MAX_HISTORY_MESSAGES = 24;
const MAX_HISTORY_CHARACTERS = 24_000;

export type StoredChatMessage = {
  role: "user" | "assistant";
  content: string;
};

export type PreparedConversation = {
  conversationId: string;
  messages: StoredChatMessage[];
};

function parseConversationId(value: string): bigint | null {
  if (!/^[1-9]\d*$/.test(value)) {
    return null;
  }

  try {
    return BigInt(value);
  } catch {
    return null;
  }
}

/**
 * Simpan pesan USER dan ambil riwayat dari database.
 *
 * conversationId null berarti membuat percakapan baru.
 * conversationId berisi ID berarti melanjutkan percakapan milik user.
 */
export async function prepareConversation(
  userId: bigint,
  conversationId: string | null,
  message: string,
): Promise<PreparedConversation | null> {
  return prisma.$transaction(async (tx) => {
    let conversationIdBigInt: bigint;

    if (conversationId === null) {
      const conversation = await tx.ai_conversations.create({
        data: {
          user_id: userId,
          title: message.slice(0, 200),
          updated_at: new Date(),
          ai_messages: {
            create: {
              role: "USER",
              content: message,
            },
          },
        },
        select: {
          id: true,
        },
      });

      conversationIdBigInt = conversation.id;
    } else {
      const parsedId = parseConversationId(conversationId);

      if (parsedId === null) {
        return null;
      }

      // Ownership diperiksa di server.
      const conversation = await tx.ai_conversations.findFirst({
        where: {
          id: parsedId,
          user_id: userId,
        },
        select: {
          id: true,
        },
      });

      if (!conversation) {
        return null;
      }

      conversationIdBigInt = conversation.id;

      await tx.ai_messages.create({
        data: {
          conversation_id: conversationIdBigInt,
          role: "USER",
          content: message,
        },
      });

      await tx.ai_conversations.update({
        where: {
          id: conversationIdBigInt,
        },
        data: {
          updated_at: new Date(),
        },
      });
    }

    // Riwayat hanya diambil dari database.
    const storedMessages = await tx.ai_messages.findMany({
      where: {
        conversation_id: conversationIdBigInt,
        role: {
          in: ["USER", "ASSISTANT"],
        },
      },
      orderBy: [
        { created_at: "desc" },
        { id: "desc" },
      ],
      take: MAX_HISTORY_MESSAGES,
      select: {
        role: true,
        content: true,
      },
    });

    // Ambil pesan terbaru sampai batas karakter tercapai.
    // Data dari database masih dalam urutan terbaru ke terlama.
    const messages: StoredChatMessage[] = [];
    let totalCharacters = 0;

    for (const item of storedMessages) {
      if (
        totalCharacters + item.content.length >
        MAX_HISTORY_CHARACTERS
      ) {
        break;
      }

      messages.push({
        role: item.role === "USER" ? "user" : "assistant",
        content: item.content,
      });

      totalCharacters += item.content.length;
    }

    // Gemini menerima riwayat dari terlama ke terbaru.
    messages.reverse();

    return {
      conversationId: conversationIdBigInt.toString(),
      messages,
    };
  });
}

/**
 * Simpan jawaban assistant hanya dari server.
 * Kepemilikan diperiksa kembali sebelum penyimpanan.
 */
export async function saveAssistantMessage(
  userId: bigint,
  conversationId: string,
  content: string,
): Promise<boolean> {
  const parsedId = parseConversationId(conversationId);

  if (parsedId === null || !content.trim()) {
    return false;
  }

  return prisma.$transaction(async (tx) => {
    const conversation = await tx.ai_conversations.findFirst({
      where: {
        id: parsedId,
        user_id: userId,
      },
      select: {
        id: true,
      },
    });

    if (!conversation) {
      return false;
    }

    await tx.ai_messages.create({
      data: {
        conversation_id: conversation.id,
        role: "ASSISTANT",
        content,
      },
    });

    await tx.ai_conversations.update({
      where: {
        id: conversation.id,
      },
      data: {
        updated_at: new Date(),
      },
    });

    return true;
  });
}
/**
 * Mengambil daftar percakapan milik user.
 */
export async function getUserConversations(userId: bigint) {
  const conversations = await prisma.ai_conversations.findMany({
    where: {
      user_id: userId,
    },
    orderBy: [
      { updated_at: "desc" },
      { id: "desc" },
    ],
    take: 50,
    select: {
      id: true,
      title: true,
      created_at: true,
      updated_at: true,
      _count: {
        select: {
          ai_messages: true,
        },
      },
    },
  });

  return conversations.map((conversation) => ({
    id: conversation.id.toString(),
    title: conversation.title ?? "Percakapan baru",
    createdAt: conversation.created_at.toISOString(),
    updatedAt: conversation.updated_at.toISOString(),
    messageCount: conversation._count.ai_messages,
  }));
}

/**
 * Mengambil detail percakapan beserta pesan.
 * Kepemilikan selalu diperiksa berdasarkan userId.
 */
export async function getUserConversationDetail(
  userId: bigint,
  conversationId: string,
) {
  const parsedId = parseConversationId(conversationId);

  if (parsedId === null) {
    return null;
  }

  const conversation = await prisma.ai_conversations.findFirst({
    where: {
      id: parsedId,
      user_id: userId,
    },
    select: {
      id: true,
      title: true,
      created_at: true,
      updated_at: true,
      ai_messages: {
        where: {
          role: {
            in: ["USER", "ASSISTANT"],
          },
        },
        orderBy: [
          { created_at: "desc" },
          { id: "desc" },
        ],
        take: 100,
        select: {
          id: true,
          role: true,
          content: true,
          created_at: true,
        },
      },
    },
  });

  if (!conversation) {
    return null;
  }

  return {
    id: conversation.id.toString(),
    title: conversation.title ?? "Percakapan baru",
    createdAt: conversation.created_at.toISOString(),
    updatedAt: conversation.updated_at.toISOString(),
    messages: conversation.ai_messages
      .reverse()
      .map((message) => ({
        id: message.id.toString(),
        role: message.role === "USER" ? "user" : "assistant",
        content: message.content,
        createdAt: message.created_at.toISOString(),
      })),
  };
}