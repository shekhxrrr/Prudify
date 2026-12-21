import "server-only";
import { isIP } from "node:net";
import { z } from "zod";
import { maxDescription } from "../intake/draft.ts";
import { models } from "../catalogue/index.ts";
import { micros } from "../catalogue/schema.ts";
import { completion, extract, modelId, maxOutput } from "./extraction.ts";
import { database, ipDigest } from "./database.ts";

const bodyLimit = 8192;
const descriptionSchema = z.strictObject({
  description: z
    .string()
    .max(maxDescription)
    .trim()
    .min(1)
    .refine(
      (v) => v.isWellFormed() && !/\p{Cc}/u.test(v.replace(/[\n\r\t]/g, "")),
    ),
});
const responseSchema = z.object({
  choices: z
    .array(
      z.object({
        finish_reason: z.literal("stop"),
        message: z.object({
          content: z.string().min(1),
          refusal: z.null().optional(),
        }),
      }),
    )
    .length(1),
});
const limit = 5;
const hold = 50_000; // 100 dispatches per UTC day, including ambiguous failures.
const context = 131072;

// This conservative hold also covers an entire context at the higher token rate.
// A catalogue change beyond the bound must disable intake pending review.
function withinBudget() {
  const model = models.find((m) => m.provider === "Groq" && m.id === modelId);
  if (
    !model ||
    model.status !== "Production" ||
    model.context !== "131,072" ||
    model.alternate
  )
    return false;
  const { input, output } = model.standard;
  return (
    maxOutput <= context &&
    [input, output].every(
      (v) => micros(v) * BigInt(context) <= BigInt(hold) * 1_000_000n,
    )
  );
}

function reply(body: unknown, status = 200) {
  return Response.json(body, {
    status,
    headers: { "Cache-Control": "private, no-store" },
  });
}
function fail(status: number, code: string) {
  return reply({ code }, status);
}

export function clientIp(headers: Headers) {
  // Direct Vercel deployment only. Development shares a single local bucket.
  if (process.env.VERCEL !== "1")
    return process.env.NODE_ENV === "development" ? "127.0.0.1" : null;
  const ip = headers.get("x-vercel-forwarded-for")?.trim() ?? "";
  if (isIP(ip) === 4) return ip;
  if (isIP(ip) !== 6 || ip.includes("%")) return null;
  const canonical = new URL("http://[" + ip + "]/").hostname.slice(1, -1);
  const mapped = /^::ffff:([a-f0-9]+):([a-f0-9]+)$/.exec(canonical);
  if (!mapped) return canonical;
  return mapped
    .slice(1)
    .flatMap((n) => [parseInt(n, 16) >> 8, parseInt(n, 16) & 255])
    .join(".");
}

export async function readJson(
  message: Request | Response,
  limit: number,
  timeout?: number,
) {
  if (Number(message.headers.get("content-length")) > limit || !message.body)
    throw new Error("Invalid size");
  const reader = message.body.getReader();
  let timedOut = false;
  const timer = timeout
    ? setTimeout(() => {
        timedOut = true;
        void reader.cancel().catch(() => {});
      }, timeout)
    : undefined;
  const decoder = new TextDecoder("utf-8", { fatal: true });
  let bytes = 0,
    text = "";
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (timedOut) throw Error("Read timeout");
      if (done) break;
      bytes += value.byteLength;
      if (bytes > limit) throw new Error("Too large");
      text += decoder.decode(value, { stream: true });
    }
    return JSON.parse(text + decoder.decode());
  } finally {
    clearTimeout(timer);
    void reader.cancel().catch(() => {});
  }
}

async function gate(ip: string) {
  const db = database();
  const window = await db
    .rpc("take_request", {
      p_scope: "intake",
      p_digest: ipDigest(ip),
      p_limit: limit,
    })
    .abortSignal(AbortSignal.timeout(2500))
    .retry(false);
  if (window.error || typeof window.data !== "boolean") return "offline";
  if (!window.data) return "rate";
  const ticket = await db
    .rpc("reserve_llm", { p_maximum: hold })
    .abortSignal(AbortSignal.timeout(2500))
    .retry(false);
  if (ticket.error) return "offline";
  if (ticket.data === null) return "budget";
  return z.uuid().safeParse(ticket.data).success ? "allowed" : "offline";
}

export async function handleIntake(request: Request) {
  // Next can use an internal hostname for request.url. Match the browser's
  // origin against the HTTP authority, without trusting forwarded host lists.
  const origin = request.headers.get("origin");
  const url = new URL(request.url);
  const host = request.headers.get("host") ?? url.host;
  const protocol = process.env.VERCEL === "1" ? "https:" : url.protocol;
  if (
    (origin && origin !== protocol + "//" + host) ||
    request.headers.get("sec-fetch-site") === "cross-site"
  )
    return fail(403, "invalid");
  if (
    request.headers.get("content-type")?.split(";")[0]?.trim().toLowerCase() !==
      "application/json" ||
    request.headers.has("content-encoding")
  )
    return fail(415, "invalid");
  let description: string;
  try {
    ({ description } = descriptionSchema.parse(
      await readJson(request, bodyLimit),
    ));
  } catch {
    return fail(400, "invalid");
  }
  const key = process.env.GROQ_API_KEY?.trim();
  try {
    const ip = clientIp(request.headers);
    if (!ip || !key || !withinBudget()) return fail(503, "offline");
    const decision = await gate(ip);
    if (decision === "offline") return fail(503, decision);
    if (decision !== "allowed") return fail(429, decision);
  } catch {
    return fail(503, "offline");
  }

  // Dispatch once only. Do not retry or release a slot on a timeout.
  const timeout = AbortSignal.timeout(8000);
  try {
    const result = await fetch(
      "https://api.groq.com/openai/v1/chat/completions",
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: "Bearer " + key,
        },
        signal: AbortSignal.any([timeout, request.signal]),
        redirect: "error",
        cache: "no-store",
        body: JSON.stringify(completion(description)),
      },
    );
    if (result.status === 429) return fail(429, "quota");
    if (!result.ok) return fail(502, "unavailable");
    try {
      const envelope = responseSchema.parse(await readJson(result, 65536));
      return reply(extract(envelope.choices[0]!.message.content, description));
    } catch {
      return timeout.aborted ? fail(504, "timeout") : fail(422, "unreadable");
    }
  } catch {
    return timeout.aborted ? fail(504, "timeout") : fail(502, "unavailable");
  }
}
