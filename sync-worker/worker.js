/**
 * KTU S4 ECE Hub — Cross-Device Cloud Sync API
 * Cloudflare Worker + Upstash Redis REST API (Zero secrets in frontend/APK)
 *
 * Required Worker Secrets (set via `wrangler secret put <NAME>`):
 *   - UPSTASH_REDIS_REST_URL
 *   - UPSTASH_REDIS_REST_TOKEN
 *   - JWT_SECRET  (random 32+ byte secret)
 *
 * Endpoints:
 *   GET  /health         -> Service status
 *   POST /api/register   -> { userId, password, confirmPassword }
 *   POST /api/login      -> { userId, password }
 *   GET  /api/sync       -> Bearer token required; returns { data, updatedAt }
 *   POST /api/sync       -> Bearer token required; saves snapshot to sync:<userId>
 */

const TOKEN_TTL_SECONDS = 30 * 24 * 60 * 60; // 30 days
const PBKDF2_ITERATIONS = 100000;
const MAX_SYNC_BYTES = 512 * 1024; // 512 KB cap to protect Upstash free tier

const CORS_HEADERS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization",
  "Access-Control-Max-Age": "86400"
};

/* --------------------------------------------------------------------------
   Helpers
   -------------------------------------------------------------------------- */
function jsonResponse(body, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      ...CORS_HEADERS
    }
  });
}

function bytesToBase64Url(bytes) {
  let binary = "";
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
}

function base64UrlToBytes(str) {
  const padded = str.replace(/-/g, "+").replace(/_/g, "/").padEnd(Math.ceil(str.length / 4) * 4, "=");
  const binary = atob(padded);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

function timingSafeEqual(a, b) {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) {
    diff |= a[i] ^ b[i];
  }
  return diff === 0;
}

function normalizeUserId(raw) {
  const id = String(raw || "").trim().toLowerCase();
  if (!/^[a-z0-9_.-]{3,24}$/.test(id)) return null;
  return id;
}

function getClientIp(request) {
  return (
    request.headers.get("CF-Connecting-IP") ||
    request.headers.get("X-Forwarded-For")?.split(",")[0]?.trim() ||
    "unknown"
  );
}

/* --------------------------------------------------------------------------
   Web Crypto PBKDF2 Password Hashing
   -------------------------------------------------------------------------- */
async function hashPassword(password, saltBytes, iterations = PBKDF2_ITERATIONS) {
  const enc = new TextEncoder();
  const keyMaterial = await crypto.subtle.importKey(
    "raw",
    enc.encode(password),
    "PBKDF2",
    false,
    ["deriveBits"]
  );
  const derivedBits = await crypto.subtle.deriveBits(
    {
      name: "PBKDF2",
      salt: saltBytes,
      iterations,
      hash: "SHA-256"
    },
    keyMaterial,
    256
  );
  return new Uint8Array(derivedBits);
}

async function createPasswordRecord(password) {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const hash = await hashPassword(password, salt, PBKDF2_ITERATIONS);
  return {
    salt: bytesToBase64Url(salt),
    hash: bytesToBase64Url(hash),
    iterations: PBKDF2_ITERATIONS
  };
}

async function verifyPassword(password, userRecord) {
  const salt = base64UrlToBytes(userRecord.salt);
  const expectedHash = base64UrlToBytes(userRecord.hash);
  const iterations = Number(userRecord.iterations) || PBKDF2_ITERATIONS;
  const computed = await hashPassword(password, salt, iterations);
  return timingSafeEqual(computed, expectedHash);
}

/* --------------------------------------------------------------------------
   Web Crypto HS256 JWT (30-Day Session Token)
   -------------------------------------------------------------------------- */
async function getHmacKey(secret) {
  const enc = new TextEncoder();
  return crypto.subtle.importKey(
    "raw",
    enc.encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign", "verify"]
  );
}

async function signJwt(userId, secret) {
  const nowSec = Math.floor(Date.now() / 1000);
  const expSec = nowSec + TOKEN_TTL_SECONDS;
  const enc = new TextEncoder();

  const headerB64 = bytesToBase64Url(enc.encode(JSON.stringify({ alg: "HS256", typ: "JWT" })));
  const payloadB64 = bytesToBase64Url(enc.encode(JSON.stringify({ sub: userId, iat: nowSec, exp: expSec })));
  const unsigned = `${headerB64}.${payloadB64}`;

  const key = await getHmacKey(secret);
  const sigBuf = await crypto.subtle.sign("HMAC", key, enc.encode(unsigned));
  const sigB64 = bytesToBase64Url(new Uint8Array(sigBuf));

  return { token: `${unsigned}.${sigB64}`, expiresAt: expSec * 1000 };
}

async function verifyJwt(token, secret) {
  if (!token || typeof token !== "string") return null;
  const parts = token.split(".");
  if (parts.length !== 3) return null;

  try {
    const [headerB64, payloadB64, sigB64] = parts;
    const enc = new TextEncoder();
    const key = await getHmacKey(secret);
    const sigBytes = base64UrlToBytes(sigB64);
    const valid = await crypto.subtle.verify("HMAC", key, sigBytes, enc.encode(`${headerB64}.${payloadB64}`));
    if (!valid) return null;

    const payload = JSON.parse(new TextDecoder().decode(base64UrlToBytes(payloadB64)));
    const nowSec = Math.floor(Date.now() / 1000);
    if (!payload?.sub || typeof payload.exp !== "number" || payload.exp <= nowSec) {
      return null;
    }
    return payload;
  } catch {
    return null;
  }
}

/* --------------------------------------------------------------------------
   Upstash Redis REST Client
   -------------------------------------------------------------------------- */
async function redisPipeline(env, commands) {
  const baseUrl = String(env.UPSTASH_REDIS_REST_URL || "").replace(/\/+$/, "");
  const token = String(env.UPSTASH_REDIS_REST_TOKEN || "").trim();
  if (!baseUrl || !token) {
    throw new Error("Server misconfigured: missing Upstash Redis secrets.");
  }

  const res = await fetch(`${baseUrl}/pipeline`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json"
    },
    body: JSON.stringify(commands)
  });

  if (!res.ok) {
    throw new Error(`Upstash Redis error: HTTP ${res.status}`);
  }
  const results = await res.json();
  if (!Array.isArray(results)) {
    throw new Error("Unexpected Upstash Redis pipeline response.");
  }
  return results;
}

async function redisCmd(env, command) {
  const [first] = await redisPipeline(env, [command]);
  if (first?.error) throw new Error(first.error);
  return first?.result;
}

/**
 * Simple fixed-window rate limiter to protect Upstash free tier.
 * Returns true if allowed, false if limit exceeded.
 */
async function checkRateLimit(env, key, maxRequests, windowSeconds) {
  try {
    const res = await redisPipeline(env, [
      ["INCR", key],
      ["EXPIRE", key, String(windowSeconds), "NX"]
    ]);
    const count = Number(res[0]?.result || 0);
    return count <= maxRequests;
  } catch {
    // Fail open only if limiter command itself errors
    return true;
  }
}

/* --------------------------------------------------------------------------
   Request Handlers
   -------------------------------------------------------------------------- */
async function readJsonBody(request) {
  const text = await request.text();
  if (text.length > MAX_SYNC_BYTES) {
    return { error: "Payload exceeds 512 KB limit.", status: 413 };
  }
  try {
    return { body: JSON.parse(text || "{}") };
  } catch {
    return { error: "Invalid JSON body.", status: 400 };
  }
}

async function handleRegister(request, env) {
  const ip = getClientIp(request);
  const allowed = await checkRateLimit(env, `rl:auth:${ip}`, 20, 900);
  if (!allowed) {
    return jsonResponse({ error: "Too many auth requests. Please wait 15 minutes." }, 429);
  }

  const parsed = await readJsonBody(request);
  if (parsed.error) return jsonResponse({ error: parsed.error }, parsed.status);

  const userId = normalizeUserId(parsed.body.userId);
  const password = String(parsed.body.password || "");
  const confirmPassword = String(parsed.body.confirmPassword || "");

  if (!userId) {
    return jsonResponse(
      { error: "User ID must be 3–24 characters using lowercase letters, numbers, _, ., or - (no spaces)." },
      400
    );
  }
  if (password.length < 6 || password.length > 128) {
    return jsonResponse({ error: "Password must be between 6 and 128 characters." }, 400);
  }
  if (password !== confirmPassword) {
    return jsonResponse({ error: "Passwords do not match." }, 400);
  }

  const pwRecord = await createPasswordRecord(password);
  const userRecord = {
    userId,
    ...pwRecord,
    createdAt: Date.now()
  };

  // Single atomic Redis SET ... NX write — impossible to overwrite or duplicate even under concurrent requests
  const setRes = await redisCmd(env, ["SET", `user:${userId}`, JSON.stringify(userRecord), "NX"]);
  if (setRes !== "OK") {
    return jsonResponse(
      { error: "This User ID is already taken. Please sign in or choose a different ID." },
      409
    );
  }

  const { token, expiresAt } = await signJwt(userId, env.JWT_SECRET);
  return jsonResponse({ ok: true, userId, token, expiresAt }, 201);
}

async function handleLogin(request, env) {
  const ip = getClientIp(request);
  const allowed = await checkRateLimit(env, `rl:auth:${ip}`, 20, 900);
  if (!allowed) {
    return jsonResponse({ error: "Too many login attempts. Please wait 15 minutes." }, 429);
  }

  const parsed = await readJsonBody(request);
  if (parsed.error) return jsonResponse({ error: parsed.error }, parsed.status);

  const userId = normalizeUserId(parsed.body.userId);
  const password = String(parsed.body.password || "");
  if (!userId || !password) {
    return jsonResponse({ error: "Enter a valid User ID and password." }, 400);
  }

  const [userRes, syncRes] = await redisPipeline(env, [
    ["GET", `user:${userId}`],
    ["GET", `sync:${userId}`]
  ]);

  if (!userRes?.result) {
    return jsonResponse({ error: "Invalid User ID or password." }, 401);
  }

  let userRecord;
  try {
    userRecord = JSON.parse(userRes.result);
  } catch {
    return jsonResponse({ error: "Account record corrupted." }, 500);
  }

  const validPw = await verifyPassword(password, userRecord);
  if (!validPw) {
    return jsonResponse({ error: "Invalid User ID or password." }, 401);
  }

  let savedData = null;
  let updatedAt = 0;
  if (syncRes?.result) {
    try {
      const parsedSync = JSON.parse(syncRes.result);
      savedData = parsedSync?.data || null;
      updatedAt = Number(parsedSync?.updatedAt || 0);
    } catch {
      savedData = null;
    }
  }

  const { token, expiresAt } = await signJwt(userId, env.JWT_SECRET);
  return jsonResponse({
    ok: true,
    userId,
    token,
    expiresAt,
    data: savedData,
    updatedAt
  });
}

async function authenticateRequest(request, env) {
  const authHeader = request.headers.get("Authorization") || "";
  const match = authHeader.match(/^Bearer\s+(.+)$/i);
  if (!match) return null;
  const payload = await verifyJwt(match[1].trim(), env.JWT_SECRET);
  return payload ? payload.sub : null;
}

async function handleGetSync(request, env) {
  const userId = await authenticateRequest(request, env);
  if (!userId) {
    return jsonResponse({ error: "Unauthorized. Please sign in again." }, 401);
  }

  const allowed = await checkRateLimit(env, `rl:sync:${userId}`, 120, 300);
  if (!allowed) {
    return jsonResponse({ error: "Sync rate limit reached. Try again shortly." }, 429);
  }

  const raw = await redisCmd(env, ["GET", `sync:${userId}`]);
  if (!raw) {
    return jsonResponse({ ok: true, userId, data: null, updatedAt: 0 });
  }

  try {
    const parsed = JSON.parse(raw);
    return jsonResponse({
      ok: true,
      userId,
      data: parsed?.data || null,
      updatedAt: Number(parsed?.updatedAt || 0)
    });
  } catch {
    return jsonResponse({ ok: true, userId, data: null, updatedAt: 0 });
  }
}

async function handlePostSync(request, env) {
  const userId = await authenticateRequest(request, env);
  if (!userId) {
    return jsonResponse({ error: "Unauthorized. Please sign in again." }, 401);
  }

  const allowed = await checkRateLimit(env, `rl:sync:${userId}`, 120, 300);
  if (!allowed) {
    return jsonResponse({ error: "Sync rate limit reached. Try again shortly." }, 429);
  }

  const parsed = await readJsonBody(request);
  if (parsed.error) return jsonResponse({ error: parsed.error }, parsed.status);

  const b = parsed.body || {};
  const snapshot = {
    completedTopics: b.completedTopics && typeof b.completedTopics === "object" ? b.completedTopics : {},
    moduleNotes: b.moduleNotes && typeof b.moduleNotes === "object" ? b.moduleNotes : {},
    customLinks: b.customLinks && typeof b.customLinks === "object" ? b.customLinks : {},
    timetableAttendance:
      b.timetableAttendance && typeof b.timetableAttendance === "object" ? b.timetableAttendance : {},
    customTimetable:
      b.customTimetable && typeof b.customTimetable === "object" ? b.customTimetable : null,
    settings: b.settings && typeof b.settings === "object" ? b.settings : {}
  };

  const updatedAt = Date.now();
  await redisCmd(env, ["SET", `sync:${userId}`, JSON.stringify({ data: snapshot, updatedAt })]);

  return jsonResponse({ ok: true, userId, updatedAt });
}

/* --------------------------------------------------------------------------
   Main Worker Entrypoint
   -------------------------------------------------------------------------- */
export default {
  async fetch(request, env) {
    if (request.method === "OPTIONS") {
      return new Response(null, { status: 204, headers: CORS_HEADERS });
    }

    const url = new URL(request.url);

    if (url.pathname === "/" || url.pathname === "/health") {
      return jsonResponse({ ok: true, service: "ktu-s4-ece-sync-worker" });
    }

    if (!env.JWT_SECRET || !env.UPSTASH_REDIS_REST_URL || !env.UPSTASH_REDIS_REST_TOKEN) {
      return jsonResponse(
        { error: "Worker secrets are not configured (UPSTASH_REDIS_REST_URL, UPSTASH_REDIS_REST_TOKEN, JWT_SECRET)." },
        500
      );
    }

    try {
      if (url.pathname === "/api/register" && request.method === "POST") {
        return await handleRegister(request, env);
      }
      if (url.pathname === "/api/login" && request.method === "POST") {
        return await handleLogin(request, env);
      }
      if (url.pathname === "/api/sync" && request.method === "GET") {
        return await handleGetSync(request, env);
      }
      if (url.pathname === "/api/sync" && request.method === "POST") {
        return await handlePostSync(request, env);
      }
      return jsonResponse({ error: "Not found" }, 404);
    } catch (err) {
      console.error("Sync worker error:", err);
      return jsonResponse({ error: "Internal sync error. Please try again later." }, 500);
    }
  }
};
