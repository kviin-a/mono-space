export type TerminalMessage = {
  role: "user" | "assistant";
  content: string;
};

type GenerateReply = (messages: TerminalMessage[]) => Promise<string>;
type WriteOutput = (text: string) => void;

const maxMessages = 12;
const maxMessageLength = 2000;
const maxConversationLength = 8000;

export async function runTerminalAgent(
  lines: AsyncIterable<string>,
  write: WriteOutput,
  generateReply: GenerateReply,
) {
  const conversation: TerminalMessage[] = [];

  write("MONO_SPACE AI (uji terminal). Ketik exit atau /exit untuk keluar.\n> ");

  for await (const line of lines) {
    const input = line.trim();

    if (!input) {
      write("> ");
      continue;
    }

    if (["exit", "quit", "/exit", "/quit"].includes(input.toLowerCase())) {
      write("Sampai jumpa.\n");
      return;
    }

    if (input.length > maxMessageLength) {
      write(`Pesan maksimal ${maxMessageLength} karakter.\n> `);
      continue;
    }

    while (
      conversation.length > 0 &&
      (conversation.length >= maxMessages ||
        conversation.reduce((total, message) => total + message.content.length, input.length) >
          maxConversationLength)
    ) {
      conversation.splice(0, 2);
    }

    conversation.push({ role: "user", content: input });
    write("Agent sedang memproses...\n");
    const reply = (await generateReply([...conversation])).trim();
    if (!reply) {
      throw new Error("Agent menerima balasan kosong dari model");
    }

    conversation.push({ role: "assistant", content: reply });
    write(`Agent: ${reply}\n> `);
  }
}
