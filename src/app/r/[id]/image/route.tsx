import { ImageResponse } from "next/og";
import { readReport } from "../../../../server/reports";
import { money } from "../../../../intake/preview";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const result = await readReport((await params).id, request.headers);
  if (result.status !== 200)
    return new Response(null, {
      status: result.status,
      headers: { "Cache-Control": "no-store" },
    });
  const r = result.view.report;
  const annual = money(r.annualSavingsUsd);
  const n = r.lines.length;
  return new ImageResponse(
    <div
      style={{
        display: "flex",
        flexDirection: "column",
        width: "100%",
        height: "100%",
        backgroundColor: "#043f34",
        color: "#fff",
        padding: "56px 72px",
        position: "relative",
      }}
    >
      <div
        style={{
          display: "flex",
          position: "absolute",
          width: 660,
          height: 660,
          right: -230,
          top: -260,
          borderRadius: 330,
          border: "88px solid #084f42",
        }}
      />
      <div
        style={{
          display: "flex",
          alignItems: "center",
          fontSize: 45,
          fontWeight: 700,
        }}
      >
        <svg width="54" height="54" viewBox="0 0 40 40">
          <path
            d="M4 38V15C4 7 10 2 18 2h17v8H18a6 6 0 0 0-6 6v16z"
            fill="#ffffff"
          />
          <path d="M15 28V16a3 3 0 0 1 3-3h17c0 9-5 15-15 15z" fill="#54ecc1" />
        </svg>
        <span style={{ marginLeft: 12 }}>Prudify</span>
        <span style={{ marginLeft: "auto", fontSize: 27, color: "#c2f6e6" }}>
          by Meterline
        </span>
      </div>
      <div
        style={{
          display: "flex",
          marginTop: 75,
          fontSize: 36,
          color: "#a0f4d7",
        }}
      >
        {r.qualityReviewRequired
          ? "Illustrative annual savings · Quality review required"
          : "Estimated annual savings"}
      </div>
      <div
        style={{
          display: "flex",
          fontSize: Math.min(132, Math.floor(1570 / annual.length)),
          letterSpacing: -3,
          fontWeight: 700,
        }}
      >
        {annual}
      </div>
      <div
        style={{
          display: "flex",
          alignItems: "center",
          marginTop: "auto",
          paddingTop: 30,
          borderTop: "2px solid #377769",
          fontSize: 32,
        }}
      >
        <span>{money(r.monthlySavingsUsd) + " per month"}</span>
        <span style={{ marginLeft: "auto", color: "#bdf5e2" }}>
          {n + " workload" + (n === 1 ? "" : "s") + "  ·  USD"}
        </span>
      </div>
    </div>,
    {
      width: 1200,
      height: 630,
      headers: {
        "Cache-Control": "private, no-store",
        "X-Robots-Tag": "noindex",
      },
    },
  );
}
