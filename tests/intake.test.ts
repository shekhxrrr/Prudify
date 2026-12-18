import { it, expect, vi, beforeEach, afterEach } from "vitest";
import { POST } from "../src/app/api/intake/route";
import { clientIp } from "../src/server/intake";
import { requestDraft } from "../src/intake/client";
import { blank, edit } from "../src/intake/draft";
import { preview } from "../src/intake/preview";
vi.mock("server-only", () => ({}));

const text =
  "Classify 1,000 monthly requests with GPT-6.3 Astra on OpenAI. 2000 input, 100 output, general quality, repeated prefix 50%, 50% can wait 24 hours.";
const good = JSON.stringify({
  overflow: false,
  lines: [
    {
      provider: "OpenAI",
      model_id: "gpt-6.3-astra",
      requests: "1000",
      input_tokens: "2000",
      output_tokens: "100",
      task: "classification",
      quality: "general",
      prefix_pct: "50",
      delay_pct: "50",
      inferred: ["task"],
    },
  ],
});
const ip = "192.0.2.10";
function send(
  body: unknown = { description: text },
  headers: Record<string, string> = {},
) {
  return POST(
    new Request("https://prudify.vercel.app/api/intake", {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "x-vercel-forwarded-for": ip,
        ...headers,
      },
      body: typeof body === "string" ? body : JSON.stringify(body),
    }),
  );
}
const mockFetch = vi.fn<typeof fetch>();
const ticket = "11de5746-1745-42a8-b10a-3a74489f99b7";
function allow() {
  mockFetch
    .mockResolvedValueOnce(Response.json(true))
    .mockResolvedValueOnce(Response.json(ticket));
}
function groq(content = good, reason = "stop") {
  return Response.json({
    choices: [
      {
        finish_reason: reason,
        message: { content, reasoning: "private-output" },
      },
    ],
  });
}

beforeEach(() => {
  vi.stubEnv("VERCEL", "1");
  vi.stubEnv("SUPABASE_URL", "https://example.supabase.co");
  vi.stubEnv("SUPABASE_SERVICE_ROLE_KEY", "stub-service-key-for-tests-only");
  vi.stubEnv("GROQ_API_KEY", "stub-groq");
  vi.stubEnv("IP_HASH_SECRET", "test-only-".repeat(4));
  mockFetch.mockReset();
  vi.stubGlobal("fetch", mockFetch);
});
afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

it("uses the platform IP, normalizes equivalent addresses, and refuses spoofed lists", () => {
  const address = (s: string) =>
    clientIp(new Headers({ "x-vercel-forwarded-for": s }));
  expect(clientIp(new Headers({ "x-forwarded-for": ip }))).toBeNull();
  expect(address(ip + ", 127.0.0.1")).toBeNull();
  expect(address("2001:0db8:0:0:0:0:0:1")).toBe("2001:db8::1");
  expect(address("::ffff:192.0.2.10")).toBe(ip);
  vi.stubEnv("VERCEL", undefined);
  vi.stubEnv("NODE_ENV", "production");
  expect(address(ip)).toBeNull();
  vi.stubEnv("NODE_ENV", "development");
  expect(address(ip)).toBe("127.0.0.1");
});
it("blocks cross-origin, unexpected content types, malformed, overlong and extra fields before dispatch", async () => {
  expect((await send({}, { origin: "https://elsewhere.invalid" })).status).toBe(
    403,
  );
  expect((await send({}, { "content-type": "text/plain" })).status).toBe(415);
  for (const bad of [
    "{",
    " ".repeat(8500) + "{}",
    { description: " " },
    { description: "a".repeat(2001) },
    { description: "hi\u0000" },
    { description: text, model: "override" },
  ])
    expect((await send(bad)).status).toBe(400);
  expect(mockFetch).not.toHaveBeenCalled();
});
it("fails closed without each server secret, the project URL or a trusted address", async () => {
  for (const key of [
    "GROQ_API_KEY",
    "IP_HASH_SECRET",
    "SUPABASE_URL",
    "SUPABASE_SERVICE_ROLE_KEY",
  ]) {
    const value = process.env[key];
    vi.stubEnv(key, undefined);
    expect((await send()).status).toBe(503);
    vi.stubEnv(key, value);
  }
  expect(
    (await send(undefined, { "x-vercel-forwarded-for": "bad" })).status,
  ).toBe(503);
  expect(mockFetch).not.toHaveBeenCalled();
});
it("passes only a keyed digest to the IP gate and stops before the budget call on denial", async () => {
  mockFetch.mockResolvedValueOnce(Response.json(false));
  const reply = await send();
  expect(reply.status).toBe(429);
  expect(await reply.json()).toEqual({ code: "rate" });
  expect(mockFetch).toHaveBeenCalledTimes(1);
  const [url, init] = mockFetch.mock.calls[0]!;
  expect(String(url)).toContain("/rpc/take_request");
  expect(JSON.parse(String(init?.body))).toEqual({
    p_scope: "intake",
    p_limit: 5,
    p_digest: expect.stringMatching(/^[a-f0-9]{64}$/),
  });
});
it("reserves a full context bound, stopping on daily exhaustion before any provider request", async () => {
  mockFetch
    .mockResolvedValueOnce(Response.json(true))
    .mockResolvedValueOnce(Response.json(null));
  const res = await send();
  expect(res.status).toBe(429);
  expect(await res.json()).toEqual({ code: "budget" });
  expect(mockFetch).toHaveBeenCalledTimes(2);
  const [url, init] = mockFetch.mock.calls[1]!;
  expect(String(url)).toContain("/rpc/reserve_llm");
  expect(JSON.parse(String(init?.body))).toEqual({ p_maximum: 50000 });
  expect(131072 * 36).toBeLessThan(50000 * 100);
});
it("fails closed on database errors and invalid reservation receipts", async () => {
  mockFetch.mockRejectedValueOnce(new Error("private database error"));
  expect((await send()).status).toBe(503);
  mockFetch
    .mockResolvedValueOnce(Response.json(true))
    .mockResolvedValueOnce(Response.json("fake"));
  expect((await send()).status).toBe(503);
  expect(mockFetch).toHaveBeenCalledTimes(3);
});
it("dispatches one bounded strict request and only returns a reviewable draft", async () => {
  allow();
  mockFetch.mockResolvedValueOnce(groq());
  const result = await send();
  expect(result.status).toBe(200);
  expect(result.headers.get("cache-control")).toContain("no-store");
  const [url, init] = mockFetch.mock.calls[2]!;
  expect(url).toBe("https://api.groq.com/openai/v1/chat/completions");
  expect(JSON.parse(String(init?.body))).toMatchObject({
    model: "openai/gpt-oss-20b",
    max_completion_tokens: 2048,
    response_format: { json_schema: { strict: true } },
  });
  const body = await result.text();
  expect(body).not.toMatch(
    /stub-|private-output|monthlySavings|calculation|192\.0\.2/,
  );
  expect(preview(JSON.parse(body).rows, false, "2026-12-18")).toBeNull();
  expect(
    preview(JSON.parse(body).rows, true, "2026-12-18")!.currentMonthlyUsd,
  ).toBe("20.00");
  expect(mockFetch).toHaveBeenCalledTimes(3);
});
it("discards truncated, oversized and malformed completions without returning raw content", async () => {
  for (const response of [
    groq("private"),
    groq(good, "length"),
    groq("a".repeat(65537)),
    Response.json({ choices: [] }),
  ]) {
    allow();
    mockFetch.mockResolvedValueOnce(response);
    const res = await send();
    expect(res.status).toBe(422);
    expect(await res.json()).toEqual({ code: "unreadable" });
  }
  expect(mockFetch).toHaveBeenCalledTimes(12);
});
it("handles provider quota, upstream errors and network failure with no retry or budget refund", async () => {
  for (const status of [429, 500]) {
    allow();
    mockFetch.mockResolvedValueOnce(new Response("private", { status }));
    const result = await send();
    expect(await result.json()).toEqual({
      code: status === 429 ? "quota" : "unavailable",
    });
  }
  allow();
  mockFetch.mockRejectedValueOnce(new Error("private"));
  expect((await send()).status).toBe(502);
  expect(mockFetch).toHaveBeenCalledTimes(9);
});
it("aborts delayed provider responses at the configured deadline and keeps the hold", async () => {
  const real = AbortSignal.timeout.bind(AbortSignal);
  const deadlines = vi
    .spyOn(AbortSignal, "timeout")
    .mockImplementation((ms) => real(ms === 8000 ? 5 : ms));
  allow();
  mockFetch.mockImplementationOnce(
    (_, init) =>
      new Promise((_, reject) => {
        init?.signal?.addEventListener(
          "abort",
          () => reject(new Error("timeout")),
          { once: true },
        );
      }),
  );
  const result = await send();
  expect(result.status).toBe(504);
  expect(deadlines).toHaveBeenCalledWith(8000);
  expect(mockFetch).toHaveBeenCalledTimes(3);
});
it("returns manual fallback messages on invalid responses and still computes without a key", async () => {
  mockFetch
    .mockResolvedValueOnce(Response.json({ rows: [blank()] }))
    .mockResolvedValueOnce(Response.json({ code: "budget" }, { status: 429 }))
    .mockRejectedValueOnce(new Error("offline"));
  for (let i = 0; i < 3; i++)
    expect(await requestDraft(text)).toHaveProperty("error");
  vi.stubEnv("GROQ_API_KEY", undefined);
  let row = blank();
  for (const [k, v] of Object.entries(JSON.parse(good).lines[0])) {
    if (k !== "inferred")
      row = edit(row, k as keyof typeof row.values, String(v));
  }
  expect(preview([row], false, "2026-12-18")!.annualSavingsUsd).toBe(
    "238.0425",
  );
  expect(mockFetch).toHaveBeenCalledTimes(3);
});
it("accepts the public origin when Next uses an internal hostname", async () => {
  vi.stubEnv("VERCEL", undefined);
  vi.stubEnv("NODE_ENV", "development");
  allow();
  mockFetch.mockResolvedValueOnce(groq());
  const res = await POST(
    new Request("http://localhost:3000/api/intake", {
      method: "POST",
      headers: {
        "content-type": "application/json",
        origin: "http://127.0.0.1:3000",
        host: "127.0.0.1:3000",
      },
      body: JSON.stringify({ description: text }),
    }),
  );
  expect(res.status).toBe(200);
});
