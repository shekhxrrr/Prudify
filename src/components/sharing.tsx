"use client";
import { useRef, useState } from "react";
import { Copy, Share2, ArrowUpRight } from "lucide-react";

export function Sharing({
  url,
  open = false,
}: {
  url: string;
  open?: boolean;
}) {
  const [notice, setNotice] = useState("");
  const field = useRef<HTMLInputElement>(null);
  async function copy() {
    try {
      await navigator.clipboard.writeText(url);
      setNotice("Link copied.");
    } catch {
      field.current?.focus();
      field.current?.select();
      setNotice("Link selected. Use your device’s Copy command.");
    }
  }
  async function share() {
    setNotice("");
    if (navigator.share) {
      try {
        await navigator.share({ title: "Prudify savings report", url });
        return;
      } catch (e) {
        if (e instanceof Error && e.name === "AbortError") return;
      }
    }
    setNotice("Opening your email app. You can also copy the link.");
    window.location.href =
      "mailto:?subject=Prudify%20savings%20report&body=" +
      encodeURIComponent(url);
  }
  return (
    <div className="pr-sharing">
      <div className="pr-actions">
        <input
          ref={field}
          aria-label="Public report link"
          readOnly
          value={url}
          onFocus={(e) => e.target.select()}
        />
        <button type="button" className="pr-action" onClick={copy}>
          <Copy size={16} aria-hidden="true" />
          Copy link
        </button>
        <button
          type="button"
          className="pr-action pr-secondary"
          onClick={share}
        >
          <Share2 size={16} aria-hidden="true" />
          Share
        </button>
      </div>
      <div className="pr-confirm" role="status">
        {notice}
      </div>
      {open && (
        <a href={url} target="_blank" rel="noopener noreferrer">
          Open saved report <ArrowUpRight size={15} aria-hidden="true" />
        </a>
      )}
    </div>
  );
}
