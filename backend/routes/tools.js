const express = require("express");
const net = require("net");
const rateLimit = require("express-rate-limit");
const { requestOnce, fetchFollow } = require("../utils/safeFetch");

const router = express.Router();

const checkLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  max: 15,
  message: { message: "Too many checks. Please try again in an hour." },
});

function parseHost(raw) {
  if (typeof raw !== "string") return null;
  let text = raw.trim();
  if (!text || text.length > 300) return null;
  if (!/^https?:\/\//i.test(text)) text = "https://" + text;
  try {
    const u = new URL(text);
    const host = u.hostname.toLowerCase();
    if (!host.includes(".") || net.isIP(host) || host.startsWith("[")) return null;
    return host;
  } catch {
    return null;
  }
}

const add = (checks, id, title, status, detail, fix, weight) =>
  checks.push({ id, title, status, detail, fix: status === "pass" ? "" : fix, weight });

router.post("/check", checkLimiter, async (req, res) => {
  const host = parseHost(req.body.url);
  if (!host) {
    return res.status(400).json({ message: "Please enter a valid website address, like example.com" });
  }

  let httpsRes = null;
  let httpsErr = null;
  let httpRes = null;

  try {
    httpsRes = await fetchFollow(new URL(`https://${host}/`));
  } catch (e) {
    httpsErr = e;
  }
  try {
    httpRes = await requestOnce(new URL(`http://${host}/`));
  } catch {
    httpRes = null;
  }

  if (httpsErr && !httpRes) {
    const code = httpsErr.code || "";
    if (code === "BLOCKED_ADDRESS") {
      return res.status(400).json({ message: "That address can't be checked." });
    }
    if (code === "ENOTFOUND" || code === "EAI_AGAIN") {
      return res.status(400).json({ message: "We couldn't find that website. Please check the address." });
    }
    return res.status(400).json({ message: "We couldn't reach that website. It may be down or blocking checks." });
  }

  const headers = (httpsRes && httpsRes.headers) || (httpRes && httpRes.headers) || {};
  const checks = [];

  // 1. HTTPS
  if (httpsRes && httpsRes.finalUrl.protocol === "https:") {
    add(checks, "https", "Secure connection (HTTPS)", "pass", "Your site loads over an encrypted connection.", "", 20);
  } else if (httpsRes) {
    add(checks, "https", "Secure connection (HTTPS)", "fail",
      "Your site sends visitors to an unencrypted page.",
      "Make sure all pages load over HTTPS.", 20);
  } else {
    const code = httpsErr && httpsErr.code;
    const reasons = {
      CERT_HAS_EXPIRED: "Your security certificate has expired, so browsers warn visitors.",
      DEPTH_ZERO_SELF_SIGNED_CERT: "Your site uses a self-signed certificate that browsers don't trust.",
      ERR_TLS_CERT_ALTNAME_INVALID: "Your certificate doesn't match your website name.",
      UNABLE_TO_VERIFY_LEAF_SIGNATURE: "Your certificate isn't fully installed or trusted.",
    };
    add(checks, "https", "Secure connection (HTTPS)", "fail",
      reasons[code] || "Your site doesn't offer a working secure (HTTPS) connection.",
      "Install a valid SSL certificate (many hosts offer one free).", 20);
  }

  // 2. Certificate expiry
  if (httpsRes && httpsRes.cert) {
    const days = Math.floor((httpsRes.cert.validTo - Date.now()) / 86400000);
    if (days > 30) {
      add(checks, "cert", "Certificate validity", "pass", `Your certificate is valid for another ${days} days.`, "", 10);
    } else if (days > 7) {
      add(checks, "cert", "Certificate validity", "warn", `Your certificate expires in ${days} days.`, "Renew your certificate soon, or turn on auto-renewal.", 10);
    } else {
      add(checks, "cert", "Certificate validity", "fail", `Your certificate expires in ${Math.max(days, 0)} days.`, "Renew your certificate right away.", 10);
    }
  } else {
    add(checks, "cert", "Certificate validity", "fail", "We couldn't verify a valid certificate.", "Install a valid SSL certificate.", 10);
  }

  // 3. HTTP -> HTTPS redirect
  if (!httpRes) {
    add(checks, "redirect", "Redirects to HTTPS", "pass", "The insecure version of your site isn't exposed.", "", 10);
  } else {
    let toHttps = false;
    if (httpRes.status >= 300 && httpRes.status < 400 && httpRes.headers.location) {
      try {
        toHttps = new URL(httpRes.headers.location, `http://${host}/`).protocol === "https:";
      } catch {}
    }
    if (toHttps) {
      add(checks, "redirect", "Redirects to HTTPS", "pass", "Visitors on the old http:// address are sent to the secure version.", "", 10);
    } else {
      add(checks, "redirect", "Redirects to HTTPS", "fail",
        "The insecure http:// version of your site still works without redirecting.",
        "Set up an automatic redirect from http to https.", 10);
    }
  }

  // 4. HSTS
  const hsts = headers["strict-transport-security"];
  if (hsts) {
    const m = /max-age=(\d+)/i.exec(hsts);
    if (m && Number(m[1]) >= 15768000) {
      add(checks, "hsts", "Forces secure connections (HSTS)", "pass", "Browsers are told to always use HTTPS for your site.", "", 15);
    } else {
      add(checks, "hsts", "Forces secure connections (HSTS)", "warn", "HSTS is on but set for too short a time.", "Set max-age to at least 6 months (15768000).", 15);
    }
  } else {
    add(checks, "hsts", "Forces secure connections (HSTS)", "fail",
      "Browsers aren't told to always use HTTPS for your site.",
      "Add the Strict-Transport-Security header.", 15);
  }

  // 5. CSP
  const csp = headers["content-security-policy"];
  if (csp) {
    add(checks, "csp", "Blocks malicious scripts (CSP)", "pass", "A content security policy limits what can run on your pages.", "", 15);
  } else {
    add(checks, "csp", "Blocks malicious scripts (CSP)", "fail",
      "Nothing limits which scripts can run on your pages, which makes some attacks easier.",
      "Add a Content-Security-Policy header.", 15);
  }

  // 6. Clickjacking
  const xfo = headers["x-frame-options"];
  if (xfo || (csp && /frame-ancestors/i.test(csp))) {
    add(checks, "frame", "Protection against clickjacking", "pass", "Other sites can't show yours inside a hidden frame.", "", 10);
  } else {
    add(checks, "frame", "Protection against clickjacking", "fail",
      "Other sites could show yours inside a hidden frame to trick visitors.",
      "Add the X-Frame-Options header (or CSP frame-ancestors).", 10);
  }

  // 7. MIME sniffing
  if (/nosniff/i.test(headers["x-content-type-options"] || "")) {
    add(checks, "nosniff", "File type protection", "pass", "Browsers won't guess file types.", "", 5);
  } else {
    add(checks, "nosniff", "File type protection", "fail", "Browsers may wrongly guess file types.", "Add X-Content-Type-Options: nosniff.", 5);
  }

  // 8. Referrer policy
  if (headers["referrer-policy"]) {
    add(checks, "referrer", "Privacy of visitor links", "pass", "You control what link details are shared with other sites.", "", 5);
  } else {
    add(checks, "referrer", "Privacy of visitor links", "warn", "Full page addresses may be shared with other sites.", "Add a Referrer-Policy header.", 5);
  }

  // 9. Cookies
  const cookies = [].concat(headers["set-cookie"] || []);
  if (!cookies.length) {
    add(checks, "cookies", "Cookie safety", "pass", "No cookies are set on your home page.", "", 5);
  } else {
    const weak = cookies.filter((c) => !/;\s*secure/i.test(c) || !/;\s*httponly/i.test(c));
    if (!weak.length) {
      add(checks, "cookies", "Cookie safety", "pass", "Your cookies are marked secure.", "", 5);
    } else {
      add(checks, "cookies", "Cookie safety", "warn", `${weak.length} cookie(s) are missing Secure or HttpOnly protection.`, "Add the Secure and HttpOnly flags to cookies.", 5);
    }
  }

  // 10. Server info leak
  const powered = headers["x-powered-by"];
  const server = headers["server"] || "";
  if (powered || /\d/.test(server)) {
    add(checks, "leak", "Hides server details", "warn", "Your server shows software details that help attackers.", "Hide the X-Powered-By and Server version headers.", 5);
  } else {
    add(checks, "leak", "Hides server details", "pass", "Your server doesn't reveal software versions.", "", 5);
  }

  const score = Math.round(
    checks.reduce((sum, c) => sum + (c.status === "pass" ? c.weight : c.status === "warn" ? c.weight / 2 : 0), 0)
  );

  res.json({
    site: host,
    score,
    checks: checks.map(({ weight, ...rest }) => rest),
  });
});

module.exports = router;
