import { Button } from "@/components/ui/button";
import { ArrowDown, ChevronDown } from "lucide-react";
import { models, checked } from "@/catalogue";
import Explorer from "@/components/explorer";
const answers = [
  [
    "What does Prudify compare?",
    "Prudify is a free LLM pricing tool by Meterline. This early release compares published text API prices. It does not estimate a specific workload or collect contact details. Searches and filters run in your browser.",
  ],
  [
    "How should I read the prices?",
    "Prices are in US dollars per million tokens. Input is the text sent to a model, output is what it generates. Cached input applies only to eligible prefix hits. Expand a model for cache writes, batch pricing and long prompts. Taxes, negotiated terms, regional premiums, tools and media are excluded.",
  ],
  [
    "How are models selected?",
    "We compare general-purpose text APIs. Position describes each provider’s lineup, not measured quality. DeepSeek lists two distinct endpoints. Groq’s middle option is a preview. Token counts can vary by model, so compare using your own samples.",
  ],
  [
    "How current are the rates?",
    "These are manually checked snapshots, not a live feed. Expand a row to visit the official source. DeepSeek shows peak prices first. Published terms and availability can change.",
  ],
];
export default function Home() {
  return (
    <>
      <a className="skip" href="#models">
        Skip to model pricing
      </a>
      <header>
        <div className="wrap bar">
          <a className="brand" href="#intro" aria-label="Prudify home">
            Prudify
          </a>
          <nav>
            <a href="#models">Model pricing</a>
            <a href="#method">Methodology</a>
          </nav>
          <span className="by">
            by <strong>Meterline</strong>
          </span>
        </div>
      </header>
      <main id="intro">
        <section className="hero">
          <div className="wrap">
            <h1>
              LLM pricing,
              <br />
              <em>made clear.</em>
            </h1>
            <p>
              Compare input, output and cached token prices across{" "}
              {models.length} models from six providers.
            </p>
            <Button asChild className="cta">
              <a href="#models">
                Explore models <ArrowDown size={17} />
              </a>
            </Button>
          </div>
        </section>
        <Explorer models={models} checked={checked} />
        <section className="wrap method" id="method">
          <h2>Methodology</h2>
          {answers.map(([heading, body]) => (
            <details key={heading}>
              <summary>
                {heading}
                <ChevronDown size={18} />
              </summary>
              <p>{body}</p>
            </details>
          ))}
        </section>
      </main>
      <footer>
        <div className="wrap bar">
          <span>Prudify by Meterline</span>
          <a href="#intro">Back to top ↑</a>
        </div>
      </footer>
    </>
  );
}
