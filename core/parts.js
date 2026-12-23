// Ledger and insights travel by content hash: the cloud (src/state-store.js) keeps each once per hash, and a
// device sends or downloads one only when its hash differs. Pure; one codec per device session.
import { CLOUD_API, CLOUD_PARTS } from "./config.js";

// Same rule as the cloud (src/state-store.js): keys sorted, so a merge that reorders keys is no change.
export const canonicalJson = value => JSON.stringify(value, (_key, item) => (item && typeof item === "object" && !Array.isArray(item)
  ? Object.fromEntries(Object.keys(item).sort().map(key => [key, item[key]]))
  : item));

export function createPartCodec(options = {}) {
  const subtle = "subtle" in options ? options.subtle : globalThis.crypto?.subtle;
  let known = {};
  const hashCache = {};
  const codec = {
    get known() { return known; },
    set known(value) { known = value; },
    // The ledger/insights JSON of this moment (taken synchronously, before any await).
    texts(source) {
      const texts = {};
      for (const name of CLOUD_PARTS) if (source[name] !== undefined) texts[name] = JSON.stringify(source[name]);
      return texts;
    },
    async hashes(texts) {
      const hashes = {};
      // No WebCrypto (insecure origin): no hashes, so the whole state is sent as before.
      if (!subtle) return hashes;
      for (const [name, text] of Object.entries(texts)) {
        const cached = hashCache[name];
        if (cached?.text === text) { hashes[name] = cached.hash; continue; }
        const digest = await subtle.digest("SHA-256", new TextEncoder().encode(canonicalJson(JSON.parse(text))));
        const hash = [...new Uint8Array(digest)].map(byte => byte.toString(16).padStart(2, "0")).join("");
        hashCache[name] = { text, hash };
        hashes[name] = hash;
      }
      return hashes;
    },
    url(hashes) {
      const have = Object.entries(hashes).map(([name, hash]) => `${name}:${hash}`).join(",");
      return have ? `${CLOUD_API}?have=${have}` : CLOUD_API;
    },
    // What the cloud holds now; a reply without parts means it holds none, so older hashes are forgotten.
    remember(body) {
      if (!body || typeof body !== "object" || !("revision" in body)) return;
      known = body.parts && typeof body.parts === "object" ? { ...body.parts } : {};
    },
    // After a pull: a part this device took over from the cloud is the cloud's part, even when tidying it on
    // arrival (ledger normalize fills defaults) changed its text. Until this device edits it, only the reference is sent.
    noteUnchanged(remoteState, localState) {
      for (const name of CLOUD_PARTS) {
        const hash = known[name];
        if (typeof hash !== "string" || remoteState?.[name] === undefined) continue;
        const text = JSON.stringify(localState[name]);
        if (text === JSON.stringify(remoteState[name])) hashCache[name] = { text, hash };
      }
    },
    // The cloud left out the parts this device said it has: put this device's copy back.
    unpack(body, texts, hashes) {
      codec.remember(body);
      const payload = body?.payload;
      if (!payload || typeof payload !== "object") return body;
      for (const name of CLOUD_PARTS) {
        const ref = payload[name];
        if (!ref || typeof ref !== "object" || typeof ref.$part !== "string") continue;
        if (hashes[name] !== ref.$part) throw new Error(`Cloud left out ${name} this device does not have`);
        payload[name] = JSON.parse(texts[name]);
      }
      return body;
    },
    // Everything except ledger/insights, taken in the same instant as the part texts.
    core(source, texts) {
      return JSON.stringify(source, function (key, value) {
        return this === source && key in texts ? undefined : value;
      });
    },
    // Whole state as JSON, with the parts the cloud already has replaced by their hash.
    pack(core, texts, hashes) {
      let out = core.slice(0, -1);
      for (const [name, text] of Object.entries(texts)) {
        // Only a real hash the cloud confirmed becomes a reference; anything else sends the full text.
        const value = typeof hashes[name] === "string" && known[name] === hashes[name] ? JSON.stringify({ $part: hashes[name] }) : text;
        out += `${out.length > 1 ? "," : ""}${JSON.stringify(name)}:${value}`;
      }
      return `${out}}`;
    },
  };
  return codec;
}
