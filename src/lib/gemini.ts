export interface GeminiPart {
  text?: string;
  inlineData?: { mimeType: string; data: string };
}

/**
 * Calls Gemini and returns parsed JSON, or null on any failure.
 * The key goes in a header (never in the URL) so it cannot end up in logs.
 */
export async function callGeminiJson<T>(options: {
  apiKey: string;
  model: string;
  parts: GeminiPart[];
  schema: Record<string, unknown>;
  timeoutMs?: number;
}): Promise<T | null> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), options.timeoutMs ?? 25_000);
  try {
    const response = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
        options.model
      )}:generateContent`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-goog-api-key": options.apiKey,
        },
        body: JSON.stringify({
          contents: [{ parts: options.parts }],
          generationConfig: {
            temperature: 0.1,
            responseMimeType: "application/json",
            responseSchema: options.schema,
          },
        }),
        signal: controller.signal,
      }
    );
    if (!response.ok) return null;
    const data = (await response.json()) as {
      candidates?: { content?: { parts?: { text?: string }[] } }[];
    };
    const raw = data.candidates?.[0]?.content?.parts?.[0]?.text;
    if (!raw) return null;
    return JSON.parse(raw) as T;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}
