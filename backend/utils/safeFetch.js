const dns = require("dns");
const http = require("http");
const https = require("https");
const net = require("net");

// True for loopback, private, link-local, CGNAT, multicast and other non-public addresses
function isPrivateIp(ip) {
  if (ip.includes(".") && !ip.includes(":")) {
    const [a, b, c] = ip.split(".").map(Number);
    return (
      a === 0 ||
      a === 10 ||
      a === 127 ||
      (a === 100 && b >= 64 && b <= 127) ||
      (a === 169 && b === 254) ||
      (a === 172 && b >= 16 && b <= 31) ||
      (a === 192 && b === 168) ||
      (a === 192 && b === 0 && c === 0) ||
      (a === 198 && (b === 18 || b === 19)) ||
      a >= 224
    );
  }

  const v6 = ip.toLowerCase();
  if (v6 === "::" || v6 === "::1") return true;

  if (v6.startsWith("::ffff:")) {
    const rest = v6.slice(7);
    if (rest.includes(".")) return isPrivateIp(rest);
    const parts = rest.split(":").map((h) => parseInt(h, 16));
    if (parts.length === 2 && parts.every((n) => !Number.isNaN(n))) {
      const v4 = [parts[0] >> 8, parts[0] & 255, parts[1] >> 8, parts[1] & 255].join(".");
      return isPrivateIp(v4);
    }
    return true;
  }

  return (
    v6.startsWith("fc") ||
    v6.startsWith("fd") ||
    /^fe[89ab]/.test(v6) ||
    v6.startsWith("ff") ||
    v6.startsWith("64:ff9b")
  );
}

// Validates the address at connection time, so DNS tricks can't bypass the check
function safeLookup(hostname, options, callback) {
  if (typeof options === "function") {
    callback = options;
    options = {};
  }
  dns.lookup(hostname, { all: true }, (err, addrs) => {
    if (err) return callback(err);
    if (!addrs.length || addrs.some((a) => isPrivateIp(a.address))) {
      const e = new Error("BLOCKED_ADDRESS");
      e.code = "BLOCKED_ADDRESS";
      return callback(e);
    }
    if (options && options.all) return callback(null, addrs);
    callback(null, addrs[0].address, addrs[0].family);
  });
}

// One GET request. Only reads headers, never downloads the page body.
function requestOnce(u) {
  return new Promise((resolve, reject) => {
    try {
      checkUrlAllowed(u);
    } catch (e) {
      return reject(e);
    }
    const isHttps = u.protocol === "https:";
    const lib = isHttps ? https : http;

    const req = lib.request(
      {
        hostname: u.hostname,
        port: u.port || (isHttps ? 443 : 80),
        path: u.pathname + u.search,
        method: "GET",
        lookup: safeLookup,
        timeout: 8000,
        headers: {
          "User-Agent": "CyvoraSecurityCheck/1.0 (passive check)",
          Accept: "text/html,*/*",
        },
      },
      (res) => {
        let cert = null;
        if (isHttps && res.socket && res.socket.getPeerCertificate) {
          const c = res.socket.getPeerCertificate();
          if (c && c.valid_to) cert = { validTo: new Date(c.valid_to) };
        }
        res.on("error", () => {});
        res.resume();
        resolve({ status: res.statusCode, headers: res.headers, cert });
        req.destroy();
      }
    );

    req.on("timeout", () => {
      const e = new Error("timeout");
      e.code = "ETIMEDOUT";
      req.destroy(e);
    });
    req.on("error", reject);
    req.end();
  });
}

function checkUrlAllowed(u) {
  const okProtocol = u.protocol === "http:" || u.protocol === "https:";
  const okPort =
    u.port === "" ||
    (u.protocol === "https:" && u.port === "443") ||
    (u.protocol === "http:" && u.port === "80");
  const bareHost = u.hostname.replace(/^\[|\]$/g, "");
  // IP literals skip DNS validation, so they are never allowed
  if (!okProtocol || !okPort || u.username || u.password || net.isIP(bareHost)) {
    const e = new Error("BLOCKED_ADDRESS");
    e.code = "BLOCKED_ADDRESS";
    throw e;
  }
}

// Follows up to 4 redirects, re-checking every hop
async function fetchFollow(u, hops = 0) {
  checkUrlAllowed(u);
  const res = await requestOnce(u);
  const loc = res.headers.location;
  if (res.status >= 300 && res.status < 400 && loc && hops < 4) {
    return fetchFollow(new URL(loc, u), hops + 1);
  }
  return { ...res, finalUrl: u };
}

module.exports = { isPrivateIp, safeLookup, requestOnce, fetchFollow, checkUrlAllowed };
