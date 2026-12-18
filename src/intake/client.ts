import { intakeResult, type Row } from "./draft.ts";
const messages = {
  invalid: "Check your description and keep it under 2,000 characters.",
  offline:
    "Plain English is unavailable because the AI service or its safety checks are offline.",
  budget: "Today’s AI allowance is used up. It resets at midnight UTC.",
  quota: "Groq has reached its free usage limit.",
  rate: "Too many descriptions from this network. Try again in a minute.",
  timeout: "The AI request timed out.",
  unreadable:
    "We couldn’t identify valid workloads. Try shorter descriptions with specific model names.",
  unavailable: "Groq couldn’t process this request.",
};
export type Extraction = { rows: Row[] } | { error: string };
export async function requestDraft(description: string): Promise<Extraction> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 16000);
  try {
    const response = await fetch("/api/intake", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ description }),
      signal: controller.signal,
      redirect: "error",
    });
    const data: unknown = await response.json();
    if (!response.ok) {
      const code =
        data && typeof data === "object" && "code" in data ? data.code : null;
      const error =
        typeof code === "string" && Object.hasOwn(messages, code)
          ? messages[code as keyof typeof messages]
          : messages.unavailable;
      return { error };
    }
    const result = intakeResult.safeParse(data);
    return result.success ? result.data : { error: messages.unreadable };
  } catch {
    return {
      error: controller.signal.aborted
        ? messages.timeout
        : messages.unavailable,
    };
  } finally {
    clearTimeout(timer);
  }
}
