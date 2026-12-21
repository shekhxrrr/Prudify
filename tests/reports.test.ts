import { readFileSync } from "node:fs";
import { PGlite } from "@electric-sql/pglite";
import {
  beforeAll,
  afterAll,
  beforeEach,
  afterEach,
  vi,
  it,
  expect,
} from "vitest";
import { POST } from "../src/app/api/reports/route";
import { readReport, reportOrigin } from "../src/server/reports";
import { social } from "../src/server/social";
import { snapshot, publicView } from "../src/server/snapshot";
import { senderFor } from "../src/server/mail";
import { estimate } from "../src/engine";
import { models } from "../src/catalogue";
import { ipDigest } from "../src/server/database";
import { contactSchema, optionFor } from "../src/lib/lead";
import { preview } from "../src/intake/preview";
import type { Row } from "../src/intake/draft";
vi.mock("server-only", () => ({}));

const pg = new PGlite();
const origin = "https://prudify.vercel.app";
const base = {
  provider: "OpenAI",
  model_id: "gpt-6.3-astra",
  task: "classification",
  quality: "general",
  requests: 1000,
  input_tokens: 2000,
  output_tokens: 100,
  prefix_bps: 5000,
  delay_bps: 5000,
};
const contact = {
  email: "TEST@example.org",
  company: "Hidden company",
  role: "Hidden role",
  spend: "Under $50",
  interest: "report",
};
const body = () => ({
  requestId: crypto.randomUUID(),
  contact,
  workloads: [base],
});
const headers = {
  "Content-Type": "application/json",
  origin,
  "x-vercel-forwarded-for": "192.0.2.55",
};
const post = (data: unknown = body(), extra: Record<string, string> = {}) =>
  POST(
    new Request(origin + "/api/reports", {
      method: "POST",
      headers: { ...headers, ...extra },
      body: typeof data === "string" ? data : JSON.stringify(data),
    }),
  );
const mail = vi.fn<typeof fetch>();
let fail = "";
async function value(sql: string, args: unknown[] = []) {
  return (await pg.query<{ data: unknown }>("select " + sql + " as data", args))
    .rows[0]!.data;
}
beforeAll(async () => {
  await pg.exec(
    "create role anon; create role authenticated; create role service_role bypassrls;",
  );
  for (const name of ["001_foundation", "002_reports"])
    await pg.exec(readFileSync("supabase/migrations/" + name + ".sql", "utf8"));
}, 30000);
afterAll(async () => {
  await pg.close();
});
beforeEach(async () => {
  await pg.exec(
    "truncate public.request_windows,public.report_quotas,public.leads,public.report_lines,public.reports;",
  );
  fail = "";
  vi.stubEnv("SUPABASE_URL", "https://test.invalid");
  vi.stubEnv("SUPABASE_SERVICE_ROLE_KEY", "a".repeat(40));
  vi.stubEnv("IP_HASH_SECRET", "b".repeat(64));
  vi.stubEnv("REPORT_ORIGIN", origin);
  vi.stubEnv("VERCEL", "1");
  vi.stubEnv("RESEND_API_KEY", "test-only");
  vi.stubEnv("RESEND_FROM", "sender@example.org");
  mail
    .mockReset()
    .mockImplementation(async () => Response.json({ id: crypto.randomUUID() }));
  // Use the real Supabase client and real SQL. Only replace the HTTP transport.
  vi.stubGlobal(
    "fetch",
    async (input: RequestInfo | URL, init: RequestInit) => {
      const url = String(input);
      if (url === "https://api.resend.com/emails") return mail(input, init);
      const name = url.split("/").at(-1)!;
      if (
        ![
          "take_request",
          "save_report",
          "read_report",
          "finish_report_mail",
        ].includes(name) ||
        name === fail
      )
        return Response.json({ message: "offline" }, { status: 500 });
      const args = JSON.parse(String(init.body));
      const keys = Object.keys(args);
      if (keys.some((k) => !/^p_[a-z]+$/.test(k))) throw Error();
      const sql =
        "public." +
        name +
        "(" +
        keys.map((k, i) => k + "=>$" + (i + 1)).join(",") +
        ")";
      const params = Object.values(args).map((v) =>
        typeof v === "object" ? JSON.stringify(v) : v,
      );
      return Response.json(await value(sql, params));
    },
  );
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

it("commits a recomputed exact report and a separate private lead", async () => {
  const res = await post();
  expect(res.status).toBe(201);
  const receipt = await res.json();
  expect(receipt).toEqual({
    id: expect.any(String),
    mail: "accepted",
    interest: "report",
  });
  expect(res.headers.get("Cache-Control")).toContain("no-store");
  expect(
    await value("(select optimized_micros::int from public.reports)"),
  ).toBe(163125);
  expect(await value("(select email from public.leads)")).toBe(
    "test@example.org",
  );
  const raw = await value("public.read_report($1)", [receipt.id]);
  expect(raw).toMatchObject({
    format: 1,
    report: {
      optimizedMonthlyUsd: "0.163125",
      annualSavingsUsd: "238.0425",
      lines: [{ workload: base }],
    },
  });
  expect(JSON.stringify(raw)).not.toMatch(
    /Hidden|@example|fingerprint|submission_id|spend_band|mail_status/,
  );
  const result = await readReport(receipt.id, new Headers(headers));
  expect(result).toEqual({ status: 200, view: publicView(raw) });
  const init = mail.mock.calls[0]![1]!;
  expect(JSON.parse(String(init.body))).toMatchObject({
    to: ["test@example.org"],
    text: expect.stringContaining(origin + "/r/" + receipt.id),
  });
  expect(new Headers(init.headers).get("Idempotency-Key")).toBe(
    "report/" + receipt.id,
  );
  expect(String(init.body)).not.toContain("Hidden");
});
it("preserves ordered calculation detail and sub-micro amounts", async () => {
  const small = {
    ...base,
    provider: "Mistral",
    model_id: "ministral-3b-2512",
    quality: "cheapest",
    requests: 1,
    input_tokens: 1,
    output_tokens: 0,
    prefix_bps: 0,
    delay_bps: 0,
  };
  const workloads = [small, base, small];
  const { id } = await (await post({ ...body(), workloads })).json();
  const expected = estimate(workloads);
  expect(
    await value("public.read_report($1) #> '{report,lines}'", [id]),
  ).toEqual(expected.lines);
  expect(
    await value(
      "(select current_micros::int from public.report_lines where ordinal=0)",
    ),
  ).toBe(0);
  expect(expected.lines[0]!.currentMonthlyUsd).not.toBe("0.00");
});
it("replays the original receipt once and rejects changed content under the same key", async () => {
  const payload = body();
  const result = await (await post(payload)).json();
  const again = await post(payload);
  expect(again.status).toBe(200);
  expect(await again.json()).toEqual(result);
  expect(
    (
      await post({
        ...payload,
        contact: { ...contact, email: "other@example.org" },
      })
    ).status,
  ).toBe(409);
  expect(mail).toHaveBeenCalledTimes(1);
  expect(await value("(select count(*)::int from public.reports)")).toBe(1);
});
it("rolls back even the quota if the last insert fails", async () => {
  const args = [
    JSON.stringify(snapshot(estimate([base]))),
    JSON.stringify({ ...contact, email: "x" }),
    crypto.randomUUID(),
    ipDigest("one"),
    ipDigest("two"),
    ipDigest("three"),
  ];
  await expect(
    value("public.save_report($1,$2,$3,$4,$5,$6,true)", args),
  ).rejects.toThrow(/check constraint/);
  for (const table of ["leads", "report_lines", "reports", "report_quotas"])
    expect(
      await value("(select count(*)::int from public." + table + ")"),
    ).toBe(0);
});
it.each(["anon", "authenticated"])("blocks browser role %s", async (role) => {
  for (const fn of [
    "read_report",
    "finish_report_mail",
    "save_report",
    "report_slot",
  ]) {
    expect(
      await value(
        "(select has_function_privilege($1,oid,'execute') from pg_proc where proname=$2)",
        [role, fn],
      ),
    ).toBe(false);
  }
  expect(
    await value("has_table_privilege($1,'public.report_quotas','select')", [
      role,
    ]),
  ).toBe(false);
  expect(
    await value(
      "(select relrowsecurity from pg_class where oid='public.report_quotas'::regclass)",
    ),
  ).toBe(true);
});
it.each([
  { email: "abc" },
  { email: "x@y.z\nBcc:a@b.org" },
  { email: "" },
  { role: "x".repeat(101) },
  { company: "x".repeat(161) },
  { role: "\u0000" },
  { spend: "million" },
  { interest: "yes" },
  { extra: 1 },
])("rejects invalid contact %# before storing", async (changes) => {
  const invalid = { ...contact, ...changes };
  expect(contactSchema.safeParse(invalid).success).toBe(false);
  expect((await post({ ...body(), contact: invalid })).status).toBe(422);
  expect(mail).not.toHaveBeenCalled();
});
it.each([
  { monthlySavingsUsd: "1000.00" },
  { report: {} },
  { description: "raw" },
  { workloads: [] },
  { workloads: [{ ...base, optimizedMonthlyUsd: "1.00" }] },
  { workloads: [{ ...base, provider: "Groq" }] },
  { workloads: [{ ...base, requests: 0 }] },
  { workloads: [{ ...base, input_tokens: 1e9 }] },
  { requestId: "bad" },
  { workloads: [{ ...base, requests: Number.MAX_SAFE_INTEGER }] },
])("rejects tampering or invalid workloads %#", async (changes) => {
  expect((await post({ ...body(), ...changes })).status).toBe(422);
  expect(mail).not.toHaveBeenCalled();
});
it("refuses foreign sites, wrong destinations, oversized bodies and bad encodings", async () => {
  expect((await post(body(), { origin: "https://evil.invalid" })).status).toBe(
    403,
  );
  expect((await post(body(), { host: "evil.invalid" })).status).toBe(403);
  expect((await post(body(), { "Content-Type": "text/plain" })).status).toBe(
    415,
  );
  expect((await post(body(), { "Content-Encoding": "gzip" })).status).toBe(415);
  expect((await post(body(), { "Content-Length": "99999" })).status).toBe(413);
  expect((await post("z".repeat(49000) + "😀".repeat(1000))).status).toBe(400);
  expect((await post("[")).status).toBe(400);
});
it("requires a trusted IP and never reflects arbitrary origins into links", async () => {
  expect(
    (
      await post(body(), {
        "x-vercel-forwarded-for": "",
        "x-forwarded-for": "192.0.2.8",
      })
    ).status,
  ).toBe(503);
  vi.stubEnv("REPORT_ORIGIN", "http://localhost:3000");
  expect(() => reportOrigin()).toThrow();
});
it("gates saved reports per minute and separates the read bucket", async () => {
  const payload = body();
  expect((await post(payload)).ok).toBe(true);
  // Seed both sides of the minute boundary so wall-clock rollover cannot flake.
  await pg.query(
    "insert into public.request_windows select 'lead',$1,date_trunc('minute',statement_timestamp())+n*interval '1 minute',5 from generate_series(0,1) n on conflict(scope,ip_digest,bucket) do update set hits=5",
    [ipDigest("save/" + headers["x-vercel-forwarded-for"])],
  );
  expect((await post()).status).toBe(429);
  expect(await readReport(crypto.randomUUID(), new Headers(headers))).toEqual({
    status: 404,
  });
  expect(
    await value(
      "(select count(*)::int from public.request_windows where ip_digest='192.0.2.55')",
    ),
  ).toBe(0);
});
it("limits email per normalized recipient without losing the fourth link", async () => {
  for (let i = 0; i < 4; i++) {
    const res = await post({
      ...body(),
      contact: {
        ...contact,
        email: i === 3 ? "test@example.org" : contact.email,
      },
    });
    expect((await res.json()).mail).toBe(i === 3 ? "limited" : "accepted");
  }
  expect(mail).toHaveBeenCalledTimes(3);
  expect(await value("(select count(*)::int from public.reports)")).toBe(4);
});
it("enforces a separate daily global storage ceiling", async () => {
  await value("public.report_slot('saves',250)");
  await pg.exec("update public.report_quotas set hits=250");
  expect((await post()).status).toBe(429);
  expect(mail).not.toHaveBeenCalled();
});
it("stores price interest only after an explicit choice tied to a small workload", async () => {
  await post({
    ...body(),
    contact: { email: contact.email, interest: "report" },
  });
  expect(
    await value("(select price_alert_consent_at from public.leads)"),
  ).toBeNull();
  const { id } = await (
    await post({ ...body(), contact: { ...contact, interest: "prices" } })
  ).json();
  expect(
    await value(
      "(select price_alert_consent_at is not null and call_requested_at is null from public.leads where report_id=$1)",
      [id],
    ),
  ).toBe(true);
  expect(
    (await post({ ...body(), contact: { ...contact, interest: "call" } }))
      .status,
  ).toBe(422);
});
it("records an inquiry only for the high band", async () => {
  const payload = {
    ...body(),
    contact: { ...contact, interest: "call" },
    workloads: [{ ...base, requests: 100000 }],
  };
  const res = await post(payload);
  expect(res.status).toBe(201);
  expect(
    await value(
      "(select call_requested_at is not null and price_alert_consent_at is null from public.leads)",
    ),
  ).toBe(true);
  expect(
    (await post({ ...payload, contact: { ...contact, interest: "prices" } }))
      .status,
  ).toBe(422);
});
it("does not solicit notifications for needs-review reports", () => {
  expect(
    [
      "needs-review",
      "already-efficient",
      "under-50",
      "standard",
      "over-1000",
    ].map(optionFor),
  ).toEqual(["report", "prices", "prices", "report", "call"]);
});
it("keeps snapshots readable after a model leaves the current catalogue", () => {
  const archive = snapshot(estimate([base]));
  const line = archive.report.lines[0]!;
  const source = archive.sources.find((m) => m.id === base.model_id)!;
  source.id = line.workload.model_id = "historic-model";
  const raw = JSON.parse(JSON.stringify(archive));
  raw.report.lines[0].email = "private";
  raw.report.lines[0].workload.notes = "private";
  raw.sources[0].company = "private";
  raw.leads = ["private"];
  const result = publicView(raw);
  expect(JSON.stringify(result)).not.toContain("private");
  expect(result.report.lines[0]!.workload.model_id).toBe("historic-model");
  raw.report.monthlySavingsUsd = "111111.11";
  expect(() => publicView(raw)).toThrow();
});
it("supports all catalogue models and 100 reviewed rows", () => {
  const lines = Array.from({ length: 100 }, (_, i) => ({
    ...base,
    provider: models[i % models.length]!.provider,
    model_id: models[i % models.length]!.id,
  }));
  expect(publicView(snapshot(estimate(lines))).report.lines).toHaveLength(100);
});
it("supports confirmed AI and manual rows through the same save path", async () => {
  const row: Row = {
    values: {
      provider: "OpenAI",
      model_id: base.model_id,
      requests: "1000",
      task: "classification",
      quality: "general",
      input_tokens: "2000",
      output_tokens: "100",
      prefix_pct: "50",
      delay_pct: "50",
    },
    marks: {},
  };
  const ai: Row = {
    ...row,
    extracted: true,
    marks: { quality: "inferred" as const },
  };
  const day = estimate([base]).catalogueChecked;
  expect(preview([ai], false, day)).toBeNull();
  for (const r of [row, ai]) {
    const workloads = preview([r], true, day)!.lines.map((l) => l.workload);
    expect((await post({ ...body(), workloads })).status).toBe(201);
  }
});
it("returns 404 on invalid and missing public identifiers", async () => {
  expect(await readReport("bad", new Headers())).toEqual({ status: 404 });
  expect(await readReport(crypto.randomUUID(), new Headers(headers))).toEqual({
    status: 404,
  });
});
it("returns a status without provider or database errors on infrastructure failure", async () => {
  fail = "read_report";
  expect(await readReport(crypto.randomUUID(), new Headers(headers))).toEqual({
    status: 503,
  });
  for (fail of ["save_report", "take_request"]) {
    const response = await post();
    expect(response.status).toBe(503);
    expect(await response.json()).toEqual({ code: "unavailable" });
  }
  expect(mail).not.toHaveBeenCalled();
});
it("produces report-specific OG and X metadata without contact fields", () => {
  const url = origin + "/r/" + crypto.randomUUID();
  const report = publicView(snapshot(estimate([base]))).report;
  const tags = social(report, url);
  expect(tags.title).toContain("$238.04");
  expect(tags.openGraph).toMatchObject({
    url,
    images: [{ url: url + "/image", width: 1200, height: 630 }],
  });
  expect(tags.twitter).toMatchObject({ card: "summary_large_image" });
  expect(
    social({ ...report, qualityReviewRequired: true }, url).title,
  ).toContain("Illustrative");
  expect(JSON.stringify(tags)).not.toMatch(/Hidden|@example/);
});
it("locks test-sender mail to the configured owner", async () => {
  vi.stubEnv("RESEND_FROM", "onboarding@resend.dev");
  vi.stubEnv("RESEND_TEST_TO", "owner@example.org");
  expect(senderFor("owner@example.org")).not.toBeNull();
  expect((await (await post()).json()).mail).toBe("unavailable");
  expect(mail).not.toHaveBeenCalled();
});
it.each([
  [403, "failed"],
  [503, "unconfirmed"],
  [200, "unconfirmed"],
] as const)(
  "retains a working report after Resend status %i",
  async (code, expected) => {
    mail.mockResolvedValueOnce(
      Response.json({ message: "internal" }, { status: code }),
    );
    const payload = body();
    const result = await (await post(payload)).json();
    expect(result.mail).toBe(expected);
    expect((await readReport(result.id, new Headers(headers))).status).toBe(
      200,
    );
    expect(await (await post(payload)).json()).toEqual(result);
    expect(mail).toHaveBeenCalledTimes(1);
  },
);
it("does not dispatch again when recording mail status fails", async () => {
  fail = "finish_report_mail";
  const payload = body();
  const result = await (await post(payload)).json();
  expect(result.mail).toBe("accepted");
  expect(await (await post(payload)).json()).toEqual({
    ...result,
    mail: "unconfirmed",
  });
  expect(mail).toHaveBeenCalledTimes(1);
});
it("keeps the link after a provider timeout", async () => {
  mail.mockRejectedValueOnce(new Error("timeout"));
  const res = await post();
  expect(res.status).toBe(201);
  expect((await res.json()).mail).toBe("unconfirmed");
});

it("enforces the read window before fetching a valid snapshot", async () => {
  const { id } = await (await post()).json();
  const digest = ipDigest("read/" + headers["x-vercel-forwarded-for"]);
  await pg.query(
    "insert into public.request_windows select 'lead',$1,date_trunc('minute',statement_timestamp())+n*interval '1 minute',90 from generate_series(0,1) n",
    [digest],
  );
  expect(await readReport(id, new Headers(headers))).toEqual({ status: 429 });
});
it("stops mail at the global ceiling and keeps the saved report", async () => {
  await value("public.report_slot('mail',90)");
  await pg.exec("update public.report_quotas set hits=90");
  const receipt = await (await post()).json();
  expect(receipt.mail).toBe("limited");
  expect((await readReport(receipt.id, new Headers(headers))).status).toBe(200);
  expect(mail).not.toHaveBeenCalled();
});
it("saves without the optional contact fields or mail credentials", async () => {
  vi.stubEnv("RESEND_API_KEY", "");
  const { id, mail: status } = await (
    await post({
      ...body(),
      contact: { email: contact.email, interest: "report" },
    })
  ).json();
  expect(status).toBe("unavailable");
  expect(
    await value(
      "(select company is null and job_role is null and spend_band is null and price_alert_consent_at is null and call_requested_at is null from public.leads where report_id=$1)",
      [id],
    ),
  ).toBe(true);
  expect(mail).not.toHaveBeenCalled();
});
