// Direct browser → Gemini API call (BYOK). This is the ONLY network destination
// in the app. No proxy, no Start-X backend, no telemetry.
const GEMINI_ENDPOINT =
  "https://generativelanguage.googleapis.com/v1beta/models";

// Checked 2026-12-01: https://ai.google.dev/gemini-api/docs/changelog
// gemini-2.5-flash routes to gemini-3.5-flash-lite as of that date.
// Header auth: https://ai.google.dev/gemini-api/docs/api-key (x-goog-api-key).
export const DEFAULT_MODEL = "gemini-3.5-flash-lite";

export async function generateText(
  prompt: string,
  apiKey: string,
  model: string = DEFAULT_MODEL,
): Promise<string> {
  if (!apiKey) {
    throw new Error(
      "Gemini API キーが未設定です（設定画面で入力してください）。",
    );
  }
  const url = `${GEMINI_ENDPOINT}/${model}:generateContent`;
  const res = await fetch(url, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-goog-api-key": apiKey,
    },
    body: JSON.stringify({
      contents: [{ parts: [{ text: prompt }] }],
    }),
  });
  if (!res.ok) {
    const detail = await res.text();
    if (
      res.status === 404 ||
      /not[_ ]found|not_found|is not supported|unknown model/i.test(detail)
    ) {
      throw new Error(
        `モデル ${model} が使えません。設定画面で別の名前を指定できます。`,
      );
    }
    throw new Error(`Gemini API error (${res.status})`);
  }
  const data = (await res.json()) as {
    candidates?: { content?: { parts?: { text?: string }[] } }[];
  };
  const text = data.candidates?.[0]?.content?.parts
    ?.map((p) => p.text ?? "")
    .join("");
  return text ?? "";
}

export const GEMINI_MODEL_LABEL = DEFAULT_MODEL;
