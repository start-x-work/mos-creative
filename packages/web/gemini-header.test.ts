import { afterEach, describe, expect, it, vi } from "vitest";
import { generateText } from "./src/lib/gemini";

describe("generateText", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("sends the API key in a header and not in the URL", async () => {
    const fetchMock = vi.fn(
      async (url: RequestInfo | URL, init?: RequestInit) => {
        void url;
        void init;
        return new Response(
          JSON.stringify({
            candidates: [{ content: { parts: [{ text: "draft" }] } }],
          }),
          { status: 200 },
        );
      },
    );
    vi.stubGlobal("fetch", fetchMock);
    await expect(
      generateText("hello", "secret-value", "some-model"),
    ).resolves.toBe("draft");
    const url = String(fetchMock.mock.calls[0]?.[0]);
    const init = fetchMock.mock.calls[0]?.[1] as RequestInit;
    const headers = init.headers as Record<string, string>;
    expect(url).not.toContain("?");
    expect(headers["x-goog-api-key"]).toBe("secret-value");
  });

  it("points to settings when the model cannot be used, without the key", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(
        async () =>
          new Response("secret-value should not leak", { status: 404 }),
      ),
    );
    await expect(
      generateText("hello", "secret-value", "some-model"),
    ).rejects.toThrow(/設定画面で別の名前を指定できます/);
    try {
      await generateText("hello", "secret-value", "some-model");
    } catch (error) {
      const message = error instanceof Error ? error.message : "";
      expect(message).not.toContain("secret-value");
    }
  });
});
