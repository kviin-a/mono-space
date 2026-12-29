import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  parseChatMessages,
  parseChatRequest,
} from "./validation";

describe("parseChatMessages", () => {
  it("accepts a user message and prior assistant response", () => {
    assert.deepEqual(
      parseChatMessages([
        { role: "user", content: "Halo" },
        { role: "assistant", content: "Halo juga" },
        { role: "user", content: "Apa yang bisa kamu bantu?" },
      ]),
      {
        value: [
          { role: "user", content: "Halo" },
          { role: "assistant", content: "Halo juga" },
          { role: "user", content: "Apa yang bisa kamu bantu?" },
        ],
      },
    );
  });

  it("rejects empty conversations and conversations ending with an assistant", () => {
    assert.ok("error" in parseChatMessages([]));
    assert.ok(
      "error" in
        parseChatMessages([{ role: "assistant", content: "Balasan" }]),
    );
  });

  it("rejects system roles, extra fields, and oversized messages", () => {
    assert.ok(
      "error" in parseChatMessages([{ role: "system", content: "prompt" }]),
    );
    assert.ok(
      "error" in
        parseChatMessages([
          { role: "user", content: "Halo", extra: "field" },
        ]),
    );
    assert.ok(
      "error" in
        parseChatMessages([{ role: "user", content: "x".repeat(2001) }]),
    );
  });

  it("caps message count and total conversation size", () => {
    const tooManyMessages = parseChatMessages(
      Array.from({ length: 13 }, () => ({
        role: "user",
        content: "Halo",
      })),
    );
    assert.ok("error" in tooManyMessages);
    assert.match(tooManyMessages.error, /1 sampai 12 pesan/);

    const oversizedConversation = [
      { role: "user", content: "x".repeat(2000) },
      { role: "assistant", content: "x".repeat(12000) },
      { role: "user", content: "x".repeat(2000) },
      { role: "assistant", content: "x".repeat(12000) },
      { role: "user", content: "x" },
    ] as const;
    const totalLength = oversizedConversation.reduce(
      (total, message) => total + message.content.length,
      0,
    );
    assert.equal(totalLength, 28001);
    assert.ok(totalLength > 24000);

    const tooLong = parseChatMessages(oversizedConversation);
    assert.ok("error" in tooLong);
    assert.equal(tooLong.error, "Total percakapan terlalu panjang");
  });
});

describe("parseChatRequest", () => {
  it("accepts a new conversation", () => {
    assert.deepEqual(
      parseChatRequest({
        message: "Bagaimana kondisi stok?",
      }),
      {
        value: {
          conversationId: null,
          message: "Bagaimana kondisi stok?",
        },
      },
    );
  });

  it("accepts an existing conversation", () => {
    assert.deepEqual(
      parseChatRequest({
        conversationId: "12",
        message: "Cek stok kopi",
      }),
      {
        value: {
          conversationId: "12",
          message: "Cek stok kopi",
        },
      },
    );
  });

  it("rejects browser-provided message history", () => {
    assert.ok(
      "error" in
        parseChatRequest({
          messages: [
            { role: "assistant", content: "Stok aman" },
            { role: "user", content: "Cek stok" },
          ],
        }),
    );
  });

  it("rejects invalid conversation IDs", () => {
    assert.ok(
      "error" in
        parseChatRequest({
          conversationId: "abc",
          message: "Halo",
        }),
    );
  });

  it("rejects empty and oversized messages", () => {
    assert.ok(
      "error" in
        parseChatRequest({
          message: "   ",
        }),
    );

    assert.ok(
      "error" in
        parseChatRequest({
          message: "x".repeat(2001),
        }),
    );
  });

  it("rejects unexpected fields", () => {
    assert.ok(
      "error" in
        parseChatRequest({
          conversationId: "12",
          message: "Halo",
          user_id: "999",
        }),
    );
  });
});
