import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { Readable } from "node:stream";
import { runTerminalAgent } from "./terminal-agent";

describe("runTerminalAgent", () => {
  it("keeps conversation context and exits on exit", async () => {
    const prompts: string[][] = [];
    const output: string[] = [];
    const lines = Readable.from(["Halo", "Siapa kamu?", "exit"]);

    await runTerminalAgent(
      lines,
      (text) => output.push(text),
      async (messages) => {
        prompts.push(messages.map((message) => `${message.role}:${message.content}`));
        return `Balasan ${prompts.length}`;
      },
    );

    assert.deepEqual(prompts, [
      ["user:Halo"],
      ["user:Halo", "assistant:Balasan 1", "user:Siapa kamu?"],
    ]);
    assert.match(output.join(""), /Agent: Balasan 1/);
    assert.match(output.join(""), /Agent: Balasan 2/);
    assert.match(output.join(""), /Agent sedang memproses/);
    assert.match(output.join(""), /Sampai jumpa/);
  });

  it("accepts the other quit command aliases", async () => {
    for (const command of ["/exit", "quit", "/quit"]) {
      const output: string[] = [];

      await runTerminalAgent(
        Readable.from([command]),
        (text) => output.push(text),
        async () => {
          assert.fail("The agent should exit without requesting a model reply");
        },
      );

      assert.match(output.join(""), /Sampai jumpa/);
    }
  });

  it("ignores blank lines and rejects an empty model reply", async () => {
    const output: string[] = [];

    await assert.rejects(
      runTerminalAgent(
        Readable.from(["   ", "Halo"]),
        (text) => output.push(text),
        async () => "  ",
      ),
      /balasan kosong/i,
    );
    assert.doesNotMatch(output.join(""), /Agent:/);
  });

  it("limits the conversation to the latest six exchanges", async () => {
    let lastPromptLength = 0;
    const lines = Readable.from([
      "Satu",
      "Dua",
      "Tiga",
      "Empat",
      "Lima",
      "Enam",
      "Tujuh",
    ]);

    await runTerminalAgent(
      lines,
      () => undefined,
      async (messages) => {
        lastPromptLength = messages.length;
        return "Oke";
      },
    );

    assert.equal(lastPromptLength, 11);
  });
});
