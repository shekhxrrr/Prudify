import "server-only";
import type { Metadata } from "next";
import { money } from "../intake/preview";
import type { DisplayReport } from "./snapshot";

export function social(report: DisplayReport, url: string): Metadata {
  const annual = money(report.annualSavingsUsd);
  const title =
    (report.qualityReviewRequired
      ? "Illustrative annual savings"
      : "Estimated annual savings") +
    " of " +
    annual +
    " | Prudify";
  const description =
    money(report.monthlySavingsUsd) +
    " in monthly savings across " +
    report.lines.length +
    " workload" +
    (report.lines.length === 1 ? "" : "s") +
    ". " +
    (report.qualityReviewRequired
      ? "Review quality before relying on this estimate."
      : "Compare model choices, costs and assumptions.");
  const image = url + "/image";
  return {
    title,
    description,
    robots: { index: false, follow: false },
    alternates: { canonical: url },
    openGraph: {
      title,
      description,
      siteName: "Prudify by Meterline",
      type: "website",
      url,
      images: [{ url: image, width: 1200, height: 630, alt: title }],
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      images: [{ url: image, alt: title }],
    },
  };
}
