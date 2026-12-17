import type { Metadata } from "next";
import "./globals.css";
export const metadata: Metadata = {
  title: "Prudify — LLM API pricing by Meterline",
  description:
    "Compare published text token prices, caching and batch options across six LLM providers.",
  metadataBase: new URL("https://prudify.vercel.app"),
};
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
