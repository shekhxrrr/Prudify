import { Button } from "@/components/ui/button";
import { ArrowDown, ChevronDown } from "lucide-react";
import { models, checked } from "@/catalogue";
import Calculator from "@/components/calculator";
import Explorer from "@/components/explorer";
const answers = [
  [
    "Where do I find my token counts?",
    "Use the usage totals from your provider. Divide input and output tokens separately by the number of requests over the same period. For the repeated share, divide the length of the identical starting text by the average input length. Use 0% if none repeats.",
  ],
  [
    "What happens to my data?",
    "Your editable workloads stay in this browser until cleared. Plain English stores the description in this tab and sends it to Groq only when you extract workloads. The server keeps rate and budget counters, including a keyed hash of your IP. Manual estimates run locally. Saving a report sends reviewed workloads and contact details to our server. Anyone with the link can see the workloads and estimates. Contact details and the original description stay out of the public report.",
  ],
  [
    "What does Prudify compare?",
    "Prudify estimates the cost of your text API workloads. It checks cheaper models against your task and quality needs, then compares routing, batch and caching options. Confirm quality on your own examples before switching.",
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
      <a className="skip" href="#calculator">
        Skip to calculator
      </a>
      <header>
        <div className="wrap bar">
          <a className="brand" href="#intro" aria-label="Prudify home">
            Prudify
          </a>
          <nav>
            <a href="#calculator">Calculator</a>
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
              Estimate your monthly spend and compare savings across{" "}
              {models.length} models from six providers.
            </p>
            <div className="hero-actions">
              <Button asChild className="cta">
                <a href="#calculator">
                  Estimate savings <ArrowDown size={17} />
                </a>
              </Button>
              <a className="explore-link" href="#models">
                Explore models
              </a>
            </div>
          </div>
        </section>
        <Calculator />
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
