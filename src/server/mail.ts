import "server-only";
import { z } from "zod";
import type { MailStatus } from "../lib/lead";
import { readJson } from "./intake";

export function senderFor(email: string) {
  const key = process.env.RESEND_API_KEY?.trim();
  const from = process.env.RESEND_FROM?.trim().toLowerCase();
  if (!key || !from || !z.email().safeParse(from).success) return null;
  if (
    from.endsWith("@resend.dev") &&
    (from !== "onboarding@resend.dev" ||
      process.env.RESEND_TEST_TO?.trim().toLowerCase() !== email)
  )
    return null;
  return { key, from };
}

// A provider identifier acknowledges submission. Inbox delivery is asynchronous.
export async function sendReport(
  sender: { key: string; from: string },
  email: string,
  id: string,
  origin: string,
): Promise<MailStatus> {
  const link = origin + "/r/" + id;
  try {
    const result = await fetch("https://api.resend.com/emails", {
      method: "POST",
      cache: "no-store",
      redirect: "error",
      signal: AbortSignal.timeout(5000),
      headers: {
        "Content-Type": "application/json",
        Authorization: "Bearer " + sender.key,
        "Idempotency-Key": "report/" + id,
      },
      body: JSON.stringify({
        from: "Prudify <" + sender.from + ">",
        to: [email],
        subject: "Your Prudify savings report",
        text: [
          "Your savings report is ready.",
          link,
          "",
          "Anyone with this link can see the workload details. Share it only with people you trust.",
          "If you did not request this report, you can ignore this message.",
          "Prudify by Meterline",
        ].join("\n"),
      }),
    });
    if (!result.ok) return result.status >= 500 ? "unconfirmed" : "failed";
    const resultId = z
      .object({ id: z.uuid() })
      .safeParse(await readJson(result, 16384));
    return resultId.success ? "accepted" : "unconfirmed";
  } catch {
    return "unconfirmed";
  }
}
