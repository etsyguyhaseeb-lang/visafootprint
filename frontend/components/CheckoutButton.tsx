"use client";
import { useEffect, useState } from "react";
import { getConfig } from "@/lib/api";
import { rdtTrack } from "@/lib/rdt";

const BASE = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000";

interface Props {
  tier: "standard" | "attorney" | "monitor";
  children: React.ReactNode;
  className?: string;
  style?: React.CSSProperties;
  block?: boolean;
}

export default function CheckoutButton({ tier, children, className, style, block }: Props) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [paused, setPaused] = useState<string>("");
  useEffect(() => { getConfig().then((c) => { if (c.scans_paused) setPaused(c.message); }); }, []);

  const TIER_VALUE: Record<string, number> = { standard: 49, attorney: 199, monitor: 19 };

  const handleClick = async () => {
    if (paused) return;
    rdtTrack("AddToCart", { value: TIER_VALUE[tier] ?? 0, currency: "USD" });
    setLoading(true);
    setError("");
    try {
      const res = await fetch(`${BASE}/api/checkout`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ tier }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.detail ?? `Error ${res.status} — please try again.`);
        return;
      }
      if (data.checkout_url) {
        window.location.href = data.checkout_url;
      } else {
        setError("No checkout URL returned. Check payment configuration.");
      }
    } catch {
      setError("Could not reach payment service. Check your connection.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div style={{ display: block ? "block" : "inline-flex", flexDirection: "column", alignItems: block ? "stretch" : "center", gap: 6, width: block ? "100%" : undefined }}>
      <button
        onClick={handleClick}
        disabled={loading || !!paused}
        className={className}
        style={{ cursor: paused ? "not-allowed" : loading ? "wait" : "pointer", opacity: loading || paused ? 0.55 : 1, width: block ? "100%" : undefined, ...style }}
      >
        {loading ? "Redirecting to payment…" : children}
      </button>
      {paused && (
        <span style={{ fontSize: 12, color: "#62626a", textAlign: "center", lineHeight: 1.4, padding: "4px 0" }}>{paused}</span>
      )}
      {error && (
        <span style={{ fontSize: 12, color: "#c0392b", textAlign: "center", lineHeight: 1.4, padding: "4px 0" }}>
          {error}
        </span>
      )}
    </div>
  );
}
