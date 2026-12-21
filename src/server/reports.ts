import "server-only";
import { z } from "zod";
import { checked } from "../catalogue";
import { estimate, workloadsSchema } from "../engine";
import {
  contactSchema,
  mailStatus,
  optionFor,
  reportId,
  type MailStatus,
} from "../lib/lead";
import { database, ipDigest } from "./database";
import { clientIp, readJson } from "./intake";
import { sendReport, senderFor } from "./mail";
import { publicView, snapshot, type SavedView } from "./snapshot";

const submission = z.strictObject({
  requestId: reportId,
  contact: contactSchema,
  workloads: workloadsSchema,
});
const stored = z.strictObject({
  id: reportId,
  mail: z.union([mailStatus, z.literal("processing")]),
  fresh: z.boolean(),
});
const limit = 48 * 1024;

export function reportOrigin() {
  const url = new URL(
    process.env.REPORT_ORIGIN?.trim() || "https://prudify.vercel.app",
  );
  const local =
    process.env.VERCEL !== "1" &&
    ["localhost", "127.0.0.1"].includes(url.hostname);
  if (
    (url.protocol !== "https:" && !(local && url.protocol === "http:")) ||
    url.username ||
    url.password ||
    url.pathname !== "/" ||
    url.search ||
    url.hash
  )
    throw Error("Invalid report origin");
  return url.origin;
}
async function rpc(name: string, args: Record<string, unknown>) {
  const result = await database()
    .rpc(name, args)
    .abortSignal(AbortSignal.timeout(3000))
    .retry(false);
  if (result.error) throw Error("Report database unavailable");
  return result.data;
}
async function gate(headers: Headers, scope: "save" | "read") {
  const local =
    process.env.VERCEL !== "1" && reportOrigin().startsWith("http://");
  const ip = local ? "127.0.0.1" : clientIp(headers);
  if (!ip) throw Error("No trusted address");
  const digest = ipDigest(scope + "/" + ip);
  const allowed = await rpc("take_request", {
    p_scope: "lead",
    p_digest: digest,
    p_limit: scope === "save" ? 5 : 90,
  });
  if (typeof allowed !== "boolean") throw Error("No counter");
  return allowed ? digest : null;
}
function reply(status: number, body: unknown) {
  return Response.json(body, {
    status,
    headers: { "Cache-Control": "private, no-store" },
  });
}
export async function save(request: Request) {
  try {
    const origin = reportOrigin();
    if (
      request.headers.get("origin") !== origin ||
      (request.headers.get("host") ?? new URL(request.url).host) !==
        new URL(origin).host
    )
      return reply(403, { code: "origin" });
    if (
      request.headers
        .get("content-type")
        ?.split(";")[0]
        ?.trim()
        .toLowerCase() !== "application/json" ||
      request.headers.has("content-encoding")
    )
      return reply(415, { code: "type" });
    if (Number(request.headers.get("content-length")) > limit)
      return reply(413, { code: "size" });
    const ip = await gate(request.headers, "save");
    if (!ip) return reply(429, { code: "rate" });
    let input;
    try {
      input = submission.safeParse(await readJson(request, limit, 3500));
    } catch {
      return reply(400, { code: "body" });
    }
    if (!input.success) return reply(422, { code: "fields" });
    const { contact, workloads, requestId } = input.data;
    const today = new Date().toISOString().slice(0, 10);
    const report = estimate(workloads, {
      asOf: today < checked ? checked : today,
    });
    if (
      contact.interest !== "report" &&
      optionFor(report.savingsBand) !== contact.interest
    )
      return reply(422, { code: "interest" });
    // All individual charges are nonnegative and bounded by the baseline total.
    if (BigInt(report.currentMonthlyUsd.split(".")[0]!) >= 9223372036854n)
      return reply(422, { code: "range" });
    const sender = senderFor(contact.email);
    const result = await rpc("save_report", {
      p_snapshot: snapshot(report),
      p_contact: contact,
      p_key: requestId,
      p_fingerprint: ipDigest("submission/" + JSON.stringify(input.data)),
      p_recipient: ipDigest("recipient/" + contact.email),
      p_ip: ip,
      p_send: Boolean(sender),
    });
    if (result?.code === "conflict") return reply(409, { code: "conflict" });
    if (result?.code === "rate") return reply(429, { code: "rate" });
    const { id, mail, fresh } = stored.parse(result);
    let status: MailStatus = mail === "processing" ? "unconfirmed" : mail;
    // Only the transaction that created the row may initiate an email.
    if (fresh && mail === "processing" && sender) {
      status = await sendReport(sender, contact.email, id, origin);
      try {
        await rpc("finish_report_mail", { p_id: id, p_status: status });
      } catch {
        // On replay a pending status remains unconfirmed. Never risk double dispatch.
      }
    }
    return reply(fresh ? 201 : 200, {
      id,
      interest: contact.interest,
      mail: status,
    });
  } catch {
    return reply(503, { code: "unavailable" });
  }
}
export type ReadResult =
  { status: 200; view: SavedView } | { status: 404 | 429 | 503 };
export async function readReport(
  id: string,
  headers: Headers,
): Promise<ReadResult> {
  if (!reportId.safeParse(id).success) return { status: 404 };
  try {
    if (!(await gate(headers, "read"))) return { status: 429 };
    const data = await rpc("read_report", { p_id: id });
    return data === null
      ? { status: 404 }
      : { status: 200, view: publicView(data) };
  } catch {
    return { status: 503 };
  }
}
