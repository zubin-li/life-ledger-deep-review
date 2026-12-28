import { createRemoteJWKSet, jwtVerify } from "jose";
import { VoiceRequestError, handleVoiceReview } from "./voice.js";
import { CalendarRequestError, handleCalendarRequest } from "./calendar.js";
import { PhotoRequestError, handlePhotoRequest } from "./photos.js";
import { handleWallRequest } from "./wall.js";
import { importInsightsWeek } from "./insights-import.js";
import { handleVersionRequest, isVersionPath } from "./version-endpoint.js";
import { compareAndSwapState, parseHaveParts, readStateRow, validPayload, writeStateRow } from "./state-store.js";

const json = (data, status = 200, extraHeaders = {}) => new Response(JSON.stringify(data), {
  status,
  headers: {
    "content-type": "application/json; charset=utf-8",
    "cache-control": "no-store",
    "x-content-type-options": "nosniff",
    ...extraHeaders,
  },
});

const javascript = source => new Response(source, {
  headers: {
    "content-type": "text/javascript; charset=utf-8",
    "cache-control": "no-store",
    "x-content-type-options": "nosniff",
  },
});

async function hashIdentity(identity) {
  const bytes = new TextEncoder().encode(identity.trim().toLowerCase());
  const digest = await crypto.subtle.digest("SHA-256", bytes);
  return [...new Uint8Array(digest)]
    .map(byte => byte.toString(16).padStart(2, "0"))
    .join("");
}

class AccessError extends Error {
  constructor(message, status) {
    super(message);
    this.status = status;
  }
}

const jwksByDomain = new Map();

function normalizedTeamDomain(value) {
  if (!value) return "";
  const url = new URL(value.startsWith("https://") ? value : `https://${value}`);
  if (url.protocol !== "https:" || !url.hostname.endsWith(".cloudflareaccess.com")) return "";
  return url.origin;
}

async function identify(request, env, allowService = false) {
  const teamDomain = normalizedTeamDomain(env.TEAM_DOMAIN);
  const audience = String(env.POLICY_AUD || "").trim();
  if (!teamDomain || !audience) {
    throw new AccessError("Cloudflare Access JWT validation is not configured", 503);
  }

  const token = request.headers.get("cf-access-jwt-assertion");
  if (!token) throw new AccessError("Cloudflare Access login required", 401);

  try {
    if (!jwksByDomain.has(teamDomain)) {
      jwksByDomain.set(
        teamDomain,
        createRemoteJWKSet(new URL(`${teamDomain}/cdn-cgi/access/certs`)),
      );
    }
    const { payload } = await jwtVerify(token, jwksByDomain.get(teamDomain), {
      issuer: teamDomain,
      audience,
      algorithms: ["RS256"],
    });
    // Access service token of the Mac insights publisher: it has no email, only its client id.
    // Accepted solely on routes that pass allowService, and always acts as the single owner.
    if (payload.common_name !== undefined) {
      const clientId = String(env.INSIGHTS_CLIENT_ID || "").trim();
      const owner = String(env.OWNER_EMAIL || "").trim();
      if (!allowService || !clientId || !owner.includes("@") || payload.common_name !== clientId) {
        throw new AccessError("Service token not allowed here", 403);
      }
      return hashIdentity(owner);
    }
    if (typeof payload.email !== "string" || !payload.email.includes("@")) {
      throw new AccessError("Authenticated identity has no email", 403);
    }
    return hashIdentity(payload.email);
  } catch (error) {
    if (error instanceof AccessError) throw error;
    // Fetching Access's signing keys failing is an outage, not an expired login: "try again", not "sign in" (M1-18).
    const code = String(error?.code || "");
    if (code === "ERR_JWKS_TIMEOUT" || code === "ERR_JWKS_INVALID" || !code.startsWith("ERR_")) {
      throw new AccessError("Sign-in check is temporarily unavailable", 503);
    }
    throw new AccessError("Invalid Cloudflare Access token", 401);
  }
}

async function identityOrResponse(request, env, allowService = false) {
  try {
    return { keyHash: await identify(request, env, allowService) };
  } catch (error) {
    if (error instanceof AccessError) return { response: json({ error: error.message }, error.status) };
    return { response: json({ error: "Unable to validate identity" }, 500) };
  }
}

async function getState(request, env) {
  const identity = await identityOrResponse(request, env);
  if (identity.response) return identity.response;

  const have = parseHaveParts(new URL(request.url).searchParams.get("have"));
  const result = await readStateRow(env.DB, identity.keyHash, have);
  return json(result.body, result.status);
}

async function putState(request, env) {
  const identity = await identityOrResponse(request, env);
  if (identity.response) return identity.response;

  let body;
  try {
    body = await request.json();
  } catch {
    return json({ error: "Invalid JSON" }, 400);
  }

  const have = parseHaveParts(new URL(request.url).searchParams.get("have"));
  const result = await writeStateRow(env.DB, identity.keyHash, body, have);
  return json(result.body, result.status);
}

async function handleApi(request, env) {
  if (!env.DB) return json({ error: "D1 binding is not configured" }, 503);
  if (request.method === "GET") return getState(request, env);
  if (request.method === "PUT") return putState(request, env);
  return json({ error: "Method not allowed" }, 405);
}

async function handleVoiceApi(request, env) {
  if (request.method !== "POST") return json({ error: "Method not allowed" }, 405);
  if (!env.DB) return json({ error: "D1 binding is not configured" }, 503);
  const identity = await identityOrResponse(request, env);
  if (identity.response) return identity.response;
  try {
    return json(await handleVoiceReview(request, env, identity.keyHash));
  } catch (error) {
    if (error instanceof VoiceRequestError) {
      return json({ error: error.message, code: error.code }, error.status);
    }
    const requestId = crypto.randomUUID();
    console.error("Voice review failed", { requestId, name: error?.name || "Error" });
    return json({ error: "Voice review could not be completed", code: "VOICE_PROCESSING_FAILED", requestId }, 502);
  }
}

async function handleCalendarApi(request, env) {
  const identity = await identityOrResponse(request, env);
  if (identity.response) return identity.response;
  try {
    return await handleCalendarRequest(request, env, identity.keyHash);
  } catch (error) {
    if (error instanceof CalendarRequestError) {
      return json({ error: error.message, code: error.code }, error.status);
    }
    const requestId = crypto.randomUUID();
    console.error("Calendar request failed", { requestId, name: error?.name || "Error" });
    return json({ error: "Calendar request could not be completed", code: "CALENDAR_FAILED", requestId }, 502);
  }
}

async function handlePhotoApi(request, env, handler = handlePhotoRequest, allowService = false) {
  const identity = await identityOrResponse(request, env, allowService);
  if (identity.response) return identity.response;
  try {
    return await handler(request, env, identity.keyHash);
  } catch (error) {
    if (error instanceof PhotoRequestError) {
      return json({ error: error.message, code: error.code }, error.status);
    }
    const requestId = crypto.randomUUID();
    console.error("Photo request failed", { requestId, name: error?.name || "Error" });
    return json({ error: "Photo request could not be completed", code: "PHOTO_FAILED", requestId }, 502);
  }
}

async function handleInsightsImport(request, env) {
  if (request.method !== "POST") return json({ error: "Method not allowed" }, 405);
  if (!env.DB) return json({ error: "D1 binding is not configured" }, 503);
  const identity = await identityOrResponse(request, env, true);
  if (identity.response) return identity.response;
  let body;
  try { body = await request.json(); } catch { return json({ error: "Invalid JSON" }, 400); }
  const result = await importInsightsWeek(env.DB, identity.keyHash, body, {
    // The nightly import only touches insights: the ledger stays a reference and is never loaded.
    read: (db, keyHash) => readStateRow(db, keyHash, { ledger: true }),
    swap: compareAndSwapState,
  });
  return json(result.body, result.status);
}

// Access cookies travel with cross-site requests, so writes must prove they come from this origin.
// Callers without either header (the nightly import script) are not browsers and pass.
function crossOriginWrite(request, url) {
  if (!url.pathname.startsWith("/api/") || ["GET", "HEAD", "OPTIONS"].includes(request.method)) return false;
  const site = request.headers.get("sec-fetch-site");
  if (site) return site !== "same-origin" && site !== "none";
  const origin = request.headers.get("origin");
  return Boolean(origin) && origin !== url.origin;
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (crossOriginWrite(request, url)) return json({ error: "Cross-origin request refused", code: "CROSS_ORIGIN_REQUEST" }, 403);
    if (url.pathname === "/deployment-mode.js") {
      return javascript('window.LIFE_LEDGER_DEPLOYMENT_MODE = "cloudflare";\n');
    }
    if (isVersionPath(url.pathname)) {
      return handleVersionRequest(request, env, { identityOrResponse, json });
    }
    // Uploads above their route's limit are turned away before the body is read into memory (M1-22).
    const declared = Number(request.headers.get("content-length") || 0);
    const cap = url.pathname.startsWith("/api/photos") ? 4 * 1024 * 1024
      : url.pathname === "/api/voice-review" ? 10 * 1024 * 1024
      : url.pathname.startsWith("/api/wall/") ? 51 * 1024 * 1024 : 0;
    if (cap && declared > cap) return json({ error: "Upload is too large", code: "PAYLOAD_TOO_LARGE" }, 413);
    if (url.pathname === "/api/state") return handleApi(request, env);
    if (url.pathname === "/api/voice-review") return handleVoiceApi(request, env);
    if (url.pathname.startsWith("/api/calendar/")) return handleCalendarApi(request, env);
    if (url.pathname.startsWith("/api/photos")) return handlePhotoApi(request, env);
    // The publisher may upload originals (PUT) but never read or delete media.
    if (url.pathname.startsWith("/api/wall/")) return handlePhotoApi(request, env, handleWallRequest, request.method === "PUT");
    if (url.pathname === "/api/insights/import") return handleInsightsImport(request, env);
    if (url.pathname.startsWith("/api/")) return json({ error: "Not found" }, 404);
    return env.ASSETS.fetch(request);
  },
};

export { compareAndSwapState, hashIdentity, identify, normalizedTeamDomain, readStateRow, validPayload, writeStateRow };
