import { useState } from "react";
import "./SecurityCheck.css";

const API_URL = import.meta.env.VITE_API_URL || "http://localhost:5000";
const ICON = { pass: "✓", warn: "!", fail: "✕" };

function verdict(score) {
  if (score >= 80) return { label: "Looking good", tone: "good" };
  if (score >= 50) return { label: "Needs attention", tone: "mid" };
  return { label: "At risk", tone: "bad" };
}

function SecurityCheck() {
  const [url, setUrl] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [result, setResult] = useState(null);

  const runCheck = async (e) => {
    e.preventDefault();
    if (!url.trim() || loading) return;

    setLoading(true);
    setError("");
    setResult(null);

    try {
      const response = await fetch(`${API_URL}/api/tools/check`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ url }),
      });
      const data = await response.json().catch(() => ({}));

      if (!response.ok) {
        setError(data.message || "Something went wrong. Please try again.");
        return;
      }
      setResult(data);
    } catch {
      setError("Cannot connect to CYVORA server. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  const v = result ? verdict(result.score) : null;
  const issues = result ? result.checks.filter((c) => c.status !== "pass").length : 0;
  const ordered = result
    ? [...result.checks].sort(
        (a, b) => ["fail", "warn", "pass"].indexOf(a.status) - ["fail", "warn", "pass"].indexOf(b.status)
      )
    : [];

  return (
    <section className="section sc-section" id="check">
      <div className="section-label">FREE TOOL — WEBSITE SECURITY CHECK</div>
      <h2>How safe is your<br />website right now?</h2>
      <p className="sc-sub">
        Enter your website address and get a security score in about 10 seconds.
        Free, no sign-up needed.
      </p>

      <form className="sc-form" onSubmit={runCheck}>
        <input
          type="text"
          placeholder="yourbusiness.com"
          value={url}
          onChange={(e) => setUrl(e.target.value)}
          maxLength={300}
          aria-label="Website address"
        />
        <button type="submit" disabled={loading || !url.trim()}>
          {loading ? "Checking…" : "Check my website →"}
        </button>
      </form>

      <p className="sc-note">
        We only read public information your site already shows every visitor,
        like loading it in a browser. Nothing is attacked or changed.
      </p>

      {error && <p className="sc-error">{error}</p>}

      {result && (
        <div className="sc-result">
          <div className="sc-summary">
            <div className={`sc-score ${v.tone}`}>
              <strong>{result.score}</strong>
              <span>/ 100</span>
            </div>
            <div>
              <p className="sc-site">{result.site}</p>
              <h3 className={`sc-verdict ${v.tone}`}>{v.label}</h3>
              <p className="sc-issues">
                {issues === 0
                  ? "No issues found."
                  : `${issues} thing${issues > 1 ? "s" : ""} to improve.`}
              </p>
            </div>
          </div>

          <ul className="sc-list">
            {ordered.map((c) => (
              <li key={c.id} className={`sc-item ${c.status}`}>
                <span className="sc-icon">{ICON[c.status]}</span>
                <div>
                  <strong>{c.title}</strong>
                  <p>{c.detail}</p>
                  {c.fix && <p className="sc-fix">How to fix: {c.fix}</p>}
                </div>
              </li>
            ))}
          </ul>

          {issues > 0 && (
            <div className="sc-cta">
              <div>
                <h4>Want us to fix this for you?</h4>
                <p>Our team can review your site and guide you step by step.</p>
              </div>
              <a href="#plans" className="primary-button">See our plans →</a>
            </div>
          )}

          <p className="sc-disclaimer">
            This is a quick, surface-level check and not a full security audit.
            A good score doesn't guarantee your site is fully secure.
          </p>
        </div>
      )}
    </section>
  );
}

export default SecurityCheck;
