#!/usr/bin/env node
/*
 * SKYSTACK web server — zero dependencies.
 * Serves the static game and an optional anonymous global leaderboard.
 *
 *   node server.mjs [--port 8787] [--host 0.0.0.0]
 *
 * Data: server/data/leaderboard.json (created at runtime).
 */
import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import os from "node:os";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)));
const SERVER_DIR = path.join(ROOT, "server");
const DATA_DIR = path.join(SERVER_DIR, "data");
const DATA_FILE = path.join(DATA_DIR, "leaderboard.json");
const APP_NAME = "SKYSTACK";

function argValue(flag, fallback) {
  const i = process.argv.indexOf(flag);
  if (i !== -1 && process.argv[i + 1]) return process.argv[i + 1];
  return fallback;
}

const PORT = Number(argValue("--port", process.env.PORT || 8787));
const HOST = argValue("--host", process.env.HOST || "0.0.0.0");
const MAX_BODY = 2048;
const MAX_ENTRIES = 200;
const POST_WINDOW_MS = 10 * 60 * 1000;
const POST_LIMIT = 40;

const MIME = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".mjs": "text/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".webmanifest": "application/manifest+json; charset=utf-8",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".svg": "image/svg+xml",
  ".ico": "image/x-icon",
  ".wav": "audio/wav",
  ".mp3": "audio/mpeg",
  ".txt": "text/plain; charset=utf-8",
  ".md": "text/markdown; charset=utf-8"
};

const SECURITY_HEADERS = {
  "X-Content-Type-Options": "nosniff",
  "X-Frame-Options": "DENY",
  "Referrer-Policy": "no-referrer",
  "Permissions-Policy": "camera=(), microphone=(), geolocation=(), payment=()",
  "Content-Security-Policy": [
    "default-src 'self'",
    "img-src 'self' data:",
    "style-src 'self' 'unsafe-inline'",
    "script-src 'self'",
    "connect-src 'self'",
    "manifest-src 'self'",
    "worker-src 'self'",
    "base-uri 'self'",
    "form-action 'none'",
    "frame-ancestors 'none'"
  ].join("; ")
};

/* ------------------------------------------------------------------ storage */

function loadBoard() {
  try {
    const raw = fs.readFileSync(DATA_FILE, "utf8").replace(/^\uFEFF/, "");
    const parsed = JSON.parse(raw);
    if (parsed && Array.isArray(parsed.entries)) {
      return parsed.entries.filter((e) => e && typeof e.name === "string" && Number.isFinite(e.score));
    }
  } catch (err) {
    if (err.code !== "ENOENT") console.warn("[leaderboard] could not read data:", err.message);
  }
  return [];
}

let entries = loadBoard();

function saveBoard() {
  try {
    fs.mkdirSync(DATA_DIR, { recursive: true });
    const tmp = DATA_FILE + ".tmp";
    fs.writeFileSync(tmp, JSON.stringify({ updated: Date.now(), entries }, null, 2) + "\n", "utf8");
    fs.renameSync(tmp, DATA_FILE);
  } catch (err) {
    console.warn("[leaderboard] could not save data:", err.message);
  }
}

function sortedEntries() {
  return entries.slice().sort((a, b) => b.score - a.score || a.time - b.time);
}

function rankOf(name) {
  const sorted = sortedEntries();
  const index = sorted.findIndex((e) => e.name === name);
  return index === -1 ? null : index + 1;
}

function top(limit) {
  const sorted = sortedEntries();
  return {
    total: sorted.length,
    updated: Date.now(),
    entries: sorted.slice(0, limit).map((e, i) => ({ rank: i + 1, name: e.name, score: e.score }))
  };
}

/* ------------------------------------------------------------------ rate limit */

const hits = new Map();

function rateLimited(ip) {
  const now = Date.now();
  const list = (hits.get(ip) || []).filter((t) => now - t < POST_WINDOW_MS);
  if (list.length >= POST_LIMIT) {
    hits.set(ip, list);
    return true;
  }
  list.push(now);
  hits.set(ip, list);
  return false;
}

setInterval(() => {
  const now = Date.now();
  for (const [ip, list] of hits) {
    const recent = list.filter((t) => now - t < POST_WINDOW_MS);
    if (recent.length) hits.set(ip, recent);
    else hits.delete(ip);
  }
}, 60 * 1000).unref();

/* ------------------------------------------------------------------ http helpers */

function sendJson(res, status, payload) {
  const body = JSON.stringify(payload);
  res.writeHead(status, {
    ...SECURITY_HEADERS,
    "Content-Type": "application/json; charset=utf-8",
    "Content-Length": Buffer.byteLength(body),
    "Cache-Control": "no-store"
  });
  res.end(body);
}

function sendError(res, status, message) {
  sendJson(res, status, { ok: false, error: message });
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    let size = 0;
    const chunks = [];
    req.on("data", (chunk) => {
      size += chunk.length;
      if (size > MAX_BODY) {
        reject(new Error("too-large"));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on("end", () => {
      try { resolve(JSON.parse(Buffer.concat(chunks).toString("utf8"))); }
      catch (err) { reject(new Error("bad-json")); }
    });
    req.on("error", reject);
  });
}

function clientIp(req) {
  const forwarded = req.headers["x-forwarded-for"];
  if (typeof forwarded === "string" && forwarded.length < 100) return forwarded.split(",")[0].trim();
  return req.socket.remoteAddress || "unknown";
}

/* ------------------------------------------------------------------ API */

async function handleApi(req, res, url) {
  if (url.pathname !== "/api/leaderboard") {
    sendError(res, 404, "not-found");
    return;
  }

  if (req.method === "GET" || req.method === "HEAD") {
    let limit = Number(url.searchParams.get("limit") || 10);
    if (!Number.isFinite(limit)) limit = 10;
    limit = Math.max(1, Math.min(50, Math.floor(limit)));
    if (req.method === "HEAD") {
      const body = JSON.stringify(top(limit));
      res.writeHead(200, {
        ...SECURITY_HEADERS,
        "Content-Type": "application/json; charset=utf-8",
        "Content-Length": Buffer.byteLength(body),
        "Cache-Control": "no-store"
      });
      res.end();
      return;
    }
    sendJson(res, 200, top(limit));
    return;
  }

  if (req.method !== "POST") {
    res.writeHead(405, { ...SECURITY_HEADERS, Allow: "GET, HEAD, POST", "Content-Type": "text/plain" });
    res.end("Method not allowed");
    return;
  }

  if (rateLimited(clientIp(req))) {
    sendError(res, 429, "rate-limited");
    return;
  }

  let body;
  try {
    body = await readBody(req);
  } catch (err) {
    sendError(res, err.message === "too-large" ? 413 : 400, err.message);
    return;
  }

  const name = String(body && body.name || "").trim().toUpperCase();
  const score = Number(body && body.score);

  if (!/^[A-Z0-9-]{3,16}$/.test(name)) {
    sendError(res, 400, "bad-name");
    return;
  }
  if (!Number.isInteger(score) || score < 0 || score > 1000000) {
    sendError(res, 400, "bad-score");
    return;
  }

  const now = Date.now();
  const existing = entries.find((e) => e.name === name);
  let improved = false;

  if (!existing) {
    entries.push({ name, score, time: now });
    improved = true;
  } else if (score > existing.score) {
    existing.score = score;
    existing.time = now;
    improved = true;
  }

  if (entries.length > MAX_ENTRIES) {
    entries = sortedEntries().slice(0, MAX_ENTRIES);
  }
  if (improved) saveBoard();

  const rank = rankOf(name);
  const best = entries.find((e) => e.name === name);
  sendJson(res, 200, {
    ok: true,
    rank,
    total: entries.length,
    best: best ? best.score : score,
    improved
  });
}

/* ------------------------------------------------------------------ static */

function safeStaticPath(pathname) {
  let decoded;
  try { decoded = decodeURIComponent(pathname); }
  catch (err) { return null; }
  if (decoded.includes("\0")) return null;
  if (decoded === "/") decoded = "/index.html";
  if (decoded.startsWith("/server/") || decoded.startsWith("/tools/") || decoded.startsWith("/.")) return null;
  if (decoded.split("/").some((part) => part.startsWith("."))) return null;
  const full = path.resolve(ROOT, "." + decoded);
  const rootWithSep = ROOT.endsWith(path.sep) ? ROOT : ROOT + path.sep;
  if (full !== ROOT && !full.startsWith(rootWithSep)) return null;
  return full;
}

function serveStatic(req, res, url) {
  const filePath = safeStaticPath(url.pathname);
  if (!filePath) {
    res.writeHead(404, { ...SECURITY_HEADERS, "Content-Type": "text/plain; charset=utf-8" });
    res.end("Not found");
    return;
  }

  fs.stat(filePath, (err, stat) => {
    if (err || !stat.isFile()) {
      res.writeHead(404, { ...SECURITY_HEADERS, "Content-Type": "text/plain; charset=utf-8" });
      res.end("Not found");
      return;
    }

    const ext = path.extname(filePath).toLowerCase();
    const type = MIME[ext] || "application/octet-stream";
    const noCache = ext === ".html" || ext === ".js" || ext === ".css" || ext === ".webmanifest";
    const headers = {
      ...SECURITY_HEADERS,
      "Content-Type": type,
      "Content-Length": stat.size,
      "Cache-Control": noCache ? "no-cache" : "public, max-age=86400",
      "Last-Modified": stat.mtime.toUTCString()
    };
    if (ext === ".webmanifest") headers["Cache-Control"] = "no-cache";

    if (req.method === "HEAD") {
      res.writeHead(200, headers);
      res.end();
      return;
    }

    res.writeHead(200, headers);
    if (req.method === "GET") {
      fs.createReadStream(filePath).pipe(res);
    } else {
      res.end();
    }
  });
}

/* ------------------------------------------------------------------ server */

const server = http.createServer(async (req, res) => {
  const started = Date.now();
  let url;
  try { url = new URL(req.url, `http://${req.headers.host || "localhost"}`); }
  catch (err) {
    sendError(res, 400, "bad-url");
    return;
  }

  try {
    if (url.pathname.startsWith("/api/")) {
      await handleApi(req, res, url);
      return;
    }
    if (req.method !== "GET" && req.method !== "HEAD") {
      res.writeHead(405, { ...SECURITY_HEADERS, Allow: "GET, HEAD" });
      res.end();
      return;
    }
    serveStatic(req, res, url);
  } catch (err) {
    console.error("[server] request failed:", err.message);
    if (!res.headersSent) sendError(res, 500, "server-error");
    else res.end();
  } finally {
    if (process.env.SKYSTACK_LOG === "1") {
      console.log(`${req.method} ${url.pathname} ${Date.now() - started}ms`);
    }
  }
});

function lanUrls() {
  const urls = [];
  const nets = os.networkInterfaces();
  for (const name of Object.keys(nets)) {
    for (const net of nets[name] || []) {
      if (net.family === "IPv4" && !net.internal) urls.push(`http://${net.address}:${PORT}`);
    }
  }
  return urls;
}

server.listen(PORT, HOST, () => {
  console.log("");
  console.log(`  ${APP_NAME} web server is running`);
  console.log(`  Local:   http://localhost:${PORT}`);
  for (const url of lanUrls()) console.log(`  Phone:   ${url}   (same Wi-Fi)`);
  console.log(`  Data:    ${path.relative(ROOT, DATA_FILE)}`);
  console.log("  Stop:    Ctrl+C");
  console.log("");
});

server.on("error", (err) => {
  if (err.code === "EADDRINUSE") {
    console.error(`Port ${PORT} is already in use. Try: node server.mjs --port 8788`);
  } else {
    console.error(err);
  }
  process.exitCode = 1;
});

process.on("SIGINT", () => {
  console.log("\nStopping SKYSTACK server…");
  server.close(() => process.exit(0));
  setTimeout(() => process.exit(0), 1200).unref();
});
