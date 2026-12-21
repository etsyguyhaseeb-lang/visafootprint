"use client";
import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import { getReport, getPdfUrl, type ReportData, type FlaggedPost } from "@/lib/api";
import CheckoutButton from "@/components/CheckoutButton";

const INK = "#1c1c1e", SOFT = "#62626a", FOG = "#f5f5f7", LINE = "#e6e6ea", BLUE = "#006fe0", TINT = "#fff1e6", ORANGE_D = "#c2500a";

const STEP_LABEL: Record<string, string> = {
  leave: "Leave it",
  explain: "Be ready to explain",
  check_form: "Check against your form",
  attorney: "Talk to an attorney first",
};

const STATUS_LABEL: Record<string, string> = {
  scanned: "Posts read",
  private: "Private account: not read",
  not_found: "Account not found: not read",
  blocked: "Could not be read",
};

function shortId(id: string) {
  return "VF-" + id.replace(/-/g, "").slice(0, 6).toUpperCase();
}

function levelLabel(score: number) {
  if (score >= 60) return "Needs attention";
  if (score >= 30) return "Some items to review";
  return "Few items found in posts we read";
}

const card: React.CSSProperties = { background: FOG, borderRadius: 24, padding: 28 };
const h2: React.CSSProperties = { fontSize: 22, fontWeight: 700, letterSpacing: "-0.02em", margin: "0 0 14px" };

function Shell({ children }: { children: React.ReactNode }) {
  return (
    <div style={{ background: "#fff", color: INK, minHeight: "100vh", paddingTop: 96, paddingBottom: 80, fontFamily: "'Plus Jakarta Sans', system-ui, sans-serif" }}>
      <div style={{ maxWidth: 860, margin: "0 auto", padding: "0 20px" }}>{children}</div>
    </div>
  );
}

function Flag({ f, n }: { f: FlaggedPost; n: number }) {
  return (
    <div style={{ ...card, marginBottom: 14 }}>
      <div style={{ fontSize: 13, color: SOFT, marginBottom: 8, fontWeight: 600 }}>
        {n}. {f.platform}{f.date ? ` · ${f.date}` : ""}
      </div>
      <p style={{ fontSize: 17, lineHeight: 1.5, margin: "0 0 10px", fontWeight: 600 }}>&ldquo;{f.text}&rdquo;</p>
      <p style={{ fontSize: 15, lineHeight: 1.6, color: SOFT, margin: "0 0 12px" }}>{f.explanation}</p>
      {f.next_step && (
        <span style={{ display: "inline-block", background: TINT, color: ORANGE_D, borderRadius: 999, padding: "6px 14px", fontSize: 13, fontWeight: 700 }}>
          Next step: {STEP_LABEL[f.next_step] ?? "Talk to an attorney first"}
        </span>
      )}
      {f.post_url && (
        <div style={{ marginTop: 10 }}>
          <a href={f.post_url} target="_blank" rel="noopener noreferrer" style={{ color: BLUE, fontSize: 14, fontWeight: 600 }}>View original post</a>
        </div>
      )}
    </div>
  );
}

export default function ReportPage() {
  const { id } = useParams<{ id: string }>();
  const [report, setReport] = useState<ReportData | null>(null);
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState("");

  useEffect(() => {
    if (!id) return;
    getReport(id as string)
      .then((data) => { setReport(data); setLoading(false); })
      .catch((e) => { setErr(e.message); setLoading(false); });
  }, [id]);

  if (loading) return (
    <Shell><p style={{ textAlign: "center", color: SOFT, paddingTop: 80 }}>Loading your report…</p></Shell>
  );

  if (err || !report) return (
    <Shell>
      <div style={{ textAlign: "center", paddingTop: 60 }}>
        <h1 style={{ fontSize: 28, fontWeight: 700, marginBottom: 10 }}>Report not available</h1>
        <p style={{ color: SOFT, marginBottom: 20 }}>{err || "This report may still be processing. Refresh in a moment."}</p>
        <a href="/screen" style={{ color: BLUE, fontWeight: 700 }}>Start a new scan</a>
      </div>
    </Shell>
  );

  const rid = report.report_ref ?? shortId(id as string);
  const first = (report.name ?? "").split(" ")[0] || "there";
  const accounts = report.accounts ?? [];
  const flags = report.flagged_posts ?? [];
  const incomplete = report.report_state === "incomplete" || !(report.posts_analyzed && report.posts_analyzed > 0) || report.risk_score == null;
  const lookback = report.lookback_months ?? 12;

  /* ───────── Scan incomplete: no score, no categories, no upsell ───────── */
  if (incomplete) return (
    <Shell>
      <p style={{ color: ORANGE_D, fontWeight: 700, fontSize: 13, letterSpacing: "0.08em", textTransform: "uppercase" }}>Scan incomplete · {rid}</p>
      <h1 style={{ fontSize: "clamp(34px,5vw,52px)", lineHeight: 1.08, letterSpacing: "-0.035em", margin: "8px 0 16px", fontWeight: 700 }}>
        We couldn&apos;t read any posts, {first}.
      </h1>
      <p style={{ fontSize: 17, lineHeight: 1.6, color: SOFT, marginBottom: 24 }}>
        So there is <strong style={{ color: INK }}>no result and no score</strong>. Not finding posts does not mean your profile is fine, so please don&apos;t treat this as a clearance.
      </p>
      <div style={{ ...card, marginBottom: 14 }}>
        <h2 style={h2}>What happened to each account</h2>
        {accounts.map((a, i) => (
          <div key={i} style={{ display: "flex", justifyContent: "space-between", gap: 12, padding: "10px 0", borderTop: i ? `1px solid ${LINE}` : "none", fontSize: 15 }}>
            <span style={{ fontWeight: 600 }}>{a.platform} {a.handle}</span>
            <span style={{ color: SOFT }}>{STATUS_LABEL[a.status] ?? "Could not be read"}</span>
          </div>
        ))}
      </div>
      <div style={{ ...card, marginBottom: 24 }}>
        <h2 style={h2}>What to try</h2>
        <ul style={{ margin: 0, paddingLeft: 20, lineHeight: 1.8, fontSize: 15 }}>
          <li>Check the handle for typos.</li>
          <li>Make sure the profile is public while we scan.</li>
          <li>Try again. Your free scan has not been used up.</li>
        </ul>
      </div>
      <a href="/screen" style={{ display: "inline-block", background: BLUE, color: "#fff", borderRadius: 999, padding: "16px 32px", fontWeight: 700, textDecoration: "none" }}>Try again</a>
    </Shell>
  );

  /* ───────── Real result ───────── */
  const score = report.risk_score as number;
  const scores = report.scores;
  const read = accounts.filter((a) => a.status === "scanned");
  const missed = accounts.filter((a) => a.status !== "scanned");

  return (
    <Shell>
      <p style={{ color: BLUE, fontWeight: 700, fontSize: 13, letterSpacing: "0.08em", textTransform: "uppercase" }}>Report ready · {rid}</p>
      <h1 style={{ fontSize: "clamp(34px,5vw,52px)", lineHeight: 1.08, letterSpacing: "-0.035em", margin: "8px 0 12px", fontWeight: 700 }}>
        Your report, {first}.
      </h1>
      <p style={{ fontSize: 15, color: SOFT, marginBottom: 24 }}>
        {read.length} of {accounts.length} account{accounts.length !== 1 ? "s" : ""} read · {report.posts_analyzed} posts analyzed · last {lookback} months · {report.country}
      </p>

      {missed.length > 0 && (
        <div style={{ background: TINT, borderRadius: 20, padding: "16px 20px", marginBottom: 16, fontSize: 15, lineHeight: 1.6 }}>
          <strong>Partial scan.</strong> We could not read: {missed.map((a) => `${a.platform} ${a.handle} (${(STATUS_LABEL[a.status] ?? "").toLowerCase()})`).join(", ")}. Nothing is said about these accounts.
        </div>
      )}

      <div style={{ background: INK, color: "#fff", borderRadius: 28, padding: 32, marginBottom: 14 }}>
        <div style={{ fontSize: 13, opacity: 0.7, fontWeight: 600 }}>Result for the posts we read</div>
        <div style={{ display: "flex", alignItems: "baseline", gap: 14, flexWrap: "wrap" }}>
          <span style={{ fontSize: 72, fontWeight: 700, letterSpacing: "-0.04em", lineHeight: 1.1 }}>{score}</span>
          <span style={{ fontSize: 20, fontWeight: 600 }}>/ 100 · {levelLabel(score)}</span>
        </div>
      </div>

      {scores && (
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(150px,1fr))", gap: 14, marginBottom: 14 }}>
          {[["Content", scores.content], ["Political", scores.political], ["Network", scores.network]].map(([l, v]) => (
            <div key={l as string} style={card}>
              <div style={{ fontSize: 13, color: SOFT, fontWeight: 600 }}>{l}</div>
              <div style={{ fontSize: 36, fontWeight: 700, letterSpacing: "-0.03em" }}>{v}</div>
            </div>
          ))}
        </div>
      )}

      {report.summary && <div style={{ ...card, marginBottom: 14 }}><h2 style={h2}>Summary</h2><p style={{ margin: 0, lineHeight: 1.65, fontSize: 15, whiteSpace: "pre-line" }}>{report.summary}</p></div>}

      <h2 style={{ ...h2, marginTop: 28 }}>{flags.length > 0 ? `Posts to review (${flags.length})` : "Flagged posts"}</h2>
      {flags.length === 0 ? (
        <div style={{ ...card, marginBottom: 14 }}>
          <p style={{ margin: 0, lineHeight: 1.6 }}>No posts were flagged among the {report.posts_analyzed} we read. This is not a clearance, and it says nothing about posts we could not read.</p>
        </div>
      ) : flags.map((f, i) => <Flag key={i} f={f} n={i + 1} />)}

      <div style={{ ...card, marginBottom: 24 }}>
        <h2 style={h2}>Your four next steps</h2>
        <ol style={{ margin: 0, paddingLeft: 20, lineHeight: 1.9, fontSize: 15 }}>
          <li><strong>Leave it.</strong> Most posts need no action.</li>
          <li><strong>Be ready to explain.</strong> Know the story behind anything flagged.</li>
          <li><strong>Check against your form.</strong> Make sure it matches what you wrote on your application.</li>
          <li><strong>Talk to an attorney first.</strong> Before you change or remove anything, ask an immigration attorney.</li>
        </ol>
      </div>

      {report.recommendations?.length > 0 && (
        <div style={{ ...card, marginBottom: 24 }}>
          <h2 style={h2}>Notes</h2>
          <ul style={{ margin: 0, paddingLeft: 20, lineHeight: 1.8, fontSize: 15 }}>
            {report.recommendations.map((r, i) => <li key={i}>{r}</li>)}
          </ul>
        </div>
      )}

      <a href={getPdfUrl(id as string)} target="_blank" rel="noopener noreferrer"
         style={{ display: "inline-block", background: BLUE, color: "#fff", borderRadius: 999, padding: "16px 32px", fontWeight: 700, textDecoration: "none", marginRight: 12 }}>
        Download PDF report
      </a>

      {/* Offers sit below the report, never beside it */}
      <div style={{ ...card, marginTop: 40 }}>
        <h2 style={h2}>Want ongoing or attorney help?</h2>
        <p style={{ color: SOFT, lineHeight: 1.6, marginTop: 0 }}>Monitor re-scans your accounts every month. The Attorney-Reviewed plan adds a licensed attorney&apos;s written review.</p>
        <div style={{ display: "flex", gap: 12, flexWrap: "wrap" }}>
          <CheckoutButton tier="monitor" style={{ background: INK, color: "#fff", border: "none", borderRadius: 999, padding: "14px 26px", fontWeight: 700 }}>Monitor — $19/month</CheckoutButton>
          <CheckoutButton tier="attorney" style={{ background: "#fff", color: INK, border: `1px solid ${INK}`, borderRadius: 999, padding: "14px 26px", fontWeight: 700 }}>Attorney-Reviewed — $199</CheckoutButton>
        </div>
        <p style={{ fontSize: 12, color: SOFT, marginTop: 16, marginBottom: 0 }}>VisaFootprint is an information tool, not legal advice, and does not predict any visa decision.</p>
      </div>
    </Shell>
  );
}
