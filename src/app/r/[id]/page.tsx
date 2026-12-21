import { cache } from "react";
import { headers } from "next/headers";
import { notFound } from "next/navigation";
import Link from "next/link";
import CostPreview from "../../../components/cost-preview";
import { Sharing } from "../../../components/sharing";
import { readReport, reportOrigin } from "../../../server/reports";
import { social } from "../../../server/social";
import "../../../components/results.css";

type Props = { params: Promise<{ id: string }> };
const get = cache(async (id: string) => readReport(id, await headers()));
export const dynamic = "force-dynamic";
export async function generateMetadata({ params }: Props) {
  const { id } = await params;
  const result = await get(id);
  if (result.status === 200)
    return social(result.view.report, reportOrigin() + "/r/" + id);
  return {
    title: "Report unavailable | Prudify",
    robots: { index: false, follow: false },
  };
}
export default async function PublicReport({ params }: Props) {
  const { id } = await params;
  const result = await get(id);
  if (result.status === 404) notFound();
  return (
    <>
      <a className="skip" href="#cost-preview">
        Skip to report
      </a>
      <header>
        <div className="wrap bar">
          <Link className="brand" href="/">
            Prudify
          </Link>
          <Link href="/#calculator" className="pr-back">
            New estimate
          </Link>
          <span className="by">
            by <strong>Meterline</strong>
          </span>
        </div>
      </header>
      <main className="wrap pr-public">
        {result.status !== 200 ? (
          <section id="cost-preview" role="alert">
            <h1>Report temporarily unavailable</h1>
            <p>
              {result.status === 429
                ? "Too many requests. Try again in a minute."
                : "We couldn’t load this report. Please try again shortly."}
            </p>
          </section>
        ) : (
          <>
            <div className="pr-archive">
              <div>
                <h1 className="sr-only">Prudify cost analysis</h1>
                <h2>Shared estimate</h2>
                <p>
                  Snapshot from {result.view.report.scenario.asOf} · Engine{" "}
                  {result.view.report.engineVersion}
                </p>
              </div>
              <Sharing url={reportOrigin() + "/r/" + id} />
            </div>
            <CostPreview
              report={result.view.report}
              sources={result.view.sources}
            />
          </>
        )}
      </main>
    </>
  );
}
