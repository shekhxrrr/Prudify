"use client";
import { useState, Fragment } from "react";
import Image from "next/image";
import {
  ChevronDown,
  Search,
  ArrowUpRight,
  ArrowDownUp,
  ArrowDown,
  ArrowUp,
  SlidersHorizontal,
} from "lucide-react";
import { Button } from "./ui/button";
import type { Model, Card } from "@/catalogue/schema";

const logos = {
  OpenAI: "openai",
  Anthropic: "claude-color",
  Google: "gemini-color",
  DeepSeek: "deepseek-color",
  Mistral: "mistral-color",
  Groq: "groq",
};
const providers = Object.keys(logos);
function usd(value: string) {
  const [whole, fraction = ""] = value.split(".");
  return "$" + whole + "." + fraction.padEnd(2, "0");
}
function Rates({ rates: r }: { rates: Card }) {
  const { cache: c, batch: b } = r;
  return (
    <div className="rates">
      <p>
        Input {usd(r.input)} · Output {usd(r.output)}
      </p>
      <p>
        <b>Cache</b>{" "}
        {typeof c === "string" ? (
          c === "unknown" ? (
            "No verified rate"
          ) : (
            "Unsupported"
          )
        ) : (
          <>
            {usd(c.read)} per million read tokens.{" "}
            {c.minimum && "Minimum " + c.minimum + " tokens. "}
            {c.writes.map(
              (w) =>
                usd(w.price) +
                " per million written tokens (" +
                w.minutes +
                " min). ",
            )}
            {c.storagePerHour &&
              usd(c.storagePerHour) + " per million stored tokens per hour. "}
            {c.rule}
          </>
        )}
      </p>
      <p>
        <b>Batch</b>{" "}
        {typeof b === "string" ? (
          b === "unknown" ? (
            "No verified rate"
          ) : (
            "Unsupported"
          )
        ) : (
          <>
            {usd(b.input)} input · {usd(b.output)} output
            {b.read && " · " + usd(b.read) + " cached input"}.{" "}
            {b.cacheStack === "no"
              ? "Cannot combine with caching."
              : b.cacheStack === "unknown"
                ? "Cache combination unverified."
                : ""}
          </>
        )}
      </p>
    </div>
  );
}
function Panel({ model: m }: { model: Model }) {
  return (
    <div className="panel" id={"detail-" + m.id}>
      <p>
        <strong>{m.id}</strong> · {m.context} context{" "}
        {m.outputLimit && " · " + m.outputLimit + " max output (standard)"}
      </p>
      <Rates rates={m.standard} />
      {m.alternate && (
        <>
          <strong>
            {"period" in m.alternate
              ? "Off-peak · outside weekdays 01:00–04:00 and 06:00–10:00 UTC, including Chinese public holidays"
              : "Above " +
                m.alternate.aboveInput.toLocaleString("en-US") +
                " input tokens"}
          </strong>
          <Rates rates={m.alternate.rates} />
        </>
      )}
      <p className="mb-3">
        {m.status === "Preview" && "Preview model. "}
        {m.notes}
      </p>
      <a className="mr-5" href={m.source} target="_blank" rel="noreferrer">
        Official pricing <ArrowUpRight size={15} />
      </a>
      <a href={m.evidence} target="_blank" rel="noreferrer">
        Model reference <ArrowUpRight size={15} />
      </a>
    </div>
  );
}
type Sort = "input" | "output";
export default function Explorer({
  models,
  checked,
}: {
  models: Model[];
  checked: string;
}) {
  const [search, setSearch] = useState(""),
    [filter, setFilter] = useState(""),
    [selected, select] = useState("");
  const [order, sort] = useState<{ key: Sort; asc: boolean } | null>(null);
  const results = models.filter(
    (m) =>
      (!filter || m.provider === filter) &&
      [m.name, m.provider, m.id]
        .join(" ")
        .toLowerCase()
        .includes(search.trim().toLowerCase()),
  );
  if (order)
    results.sort(
      (a, b) =>
        (Number(a.standard[order.key]) - Number(b.standard[order.key])) *
        (order.asc ? 1 : -1),
    );
  const date = new Date(checked).toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  });
  return (
    <section id="models" className="wrap">
      <div className="toolbar">
        <div>
          <h2>Model pricing</h2>
          <p className="meta">
            USD per 1M tokens <span>·</span> Checked {date}
          </p>
        </div>
        <div className="filters">
          <label>
            <Search size={18} />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search models"
              aria-label="Search models"
            />
          </label>
          <label>
            <SlidersHorizontal size={16} />
            <select
              aria-label="Filter by provider"
              value={filter}
              onChange={(e) => setFilter(e.target.value)}
            >
              <option value="">All providers</option>
              {providers.map((x) => (
                <option key={x}>{x}</option>
              ))}
            </select>
            <ChevronDown size={15} />
          </label>
        </div>
      </div>
      <span role="status" className="sr-only">
        {results.length} models
      </span>
      <div className="tablebox">
        <table aria-label="API prices in US dollars per million text tokens">
          <thead>
            <tr>
              <th>Model</th>
              <th className="wider">Provider</th>
              <th className="wide">Position</th>
              {(["input", "output"] as const).map((key) => {
                const active = order?.key === key;
                const Icon = active
                  ? order.asc
                    ? ArrowUp
                    : ArrowDown
                  : ArrowDownUp;
                return (
                  <th
                    key={key}
                    aria-sort={
                      active ? (order.asc ? "ascending" : "descending") : "none"
                    }
                  >
                    <button
                      onClick={() => sort({ key, asc: !active || !order.asc })}
                    >
                      {key === "input" ? "Input" : "Output"} <Icon size={13} />
                    </button>
                  </th>
                );
              })}
              <th className="wide">Cached input</th>
              <th>
                <span className="sr-only">Details</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {results.map((m) => {
              const open = selected === m.id,
                toggle = () => select(open ? "" : m.id);
              return (
                <Fragment key={m.id}>
                  <tr className={open ? "item opened" : "item"}>
                    <th scope="row">
                      <button
                        className="model"
                        onClick={toggle}
                        aria-expanded={open}
                      >
                        <Image
                          src={"/providers/" + logos[m.provider] + ".svg"}
                          width={23}
                          height={23}
                          alt=""
                          unoptimized
                        />
                        <span>
                          {m.name}
                          {m.status === "Preview" && " (preview)"}
                          <small>
                            {m.provider} · {m.position}
                          </small>
                        </span>
                      </button>
                    </th>
                    <td className="wider">{m.provider}</td>
                    <td className="wide">
                      <span data-tier={m.position}>{m.position}</span>
                    </td>
                    <td>{usd(m.standard.input)}</td>
                    <td>{usd(m.standard.output)}</td>
                    <td className="wide">
                      {typeof m.standard.cache === "string"
                        ? "—"
                        : usd(m.standard.cache.read)}
                    </td>
                    <td>
                      <Button
                        aria-label={
                          (open ? "Hide" : "Show") + " details for " + m.name
                        }
                        variant="ghost"
                        aria-expanded={open}
                        onClick={toggle}
                      >
                        <ChevronDown size={17} />
                      </Button>
                    </td>
                  </tr>
                  {open && (
                    <tr>
                      <td colSpan={7}>
                        <Panel model={m} />
                      </td>
                    </tr>
                  )}
                </Fragment>
              );
            })}
          </tbody>
        </table>
        {!results.length && (
          <div className="empty">
            <p>No matching models.</p>
            <Button
              onClick={() => {
                setFilter("");
                setSearch("");
              }}
            >
              Clear filters
            </Button>
          </div>
        )}
      </div>
      <p className="meta footnote">
        Standard text rates for short prompts. DeepSeek uses peak rates. A dash
        means no verified cache rate.
      </p>
    </section>
  );
}
