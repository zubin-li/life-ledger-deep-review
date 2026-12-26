// Life Ledger data core: the sidebar profile (display name + photo + framing) and the view choices that travel
// with synced records. Pure rules; storage and the dialog live in the page.
import { profileFrame, validAvatar } from "./preferences.js";

export const PROFILE_KEY = "life-ledger-device-profile";
export const CLOUD_URL_KEY = "life-ledger-cloud-url";

export function profileUpdatedAt(value) {
  const updatedAt = Number(value);
  return Number.isSafeInteger(updatedAt) && updatedAt >= 0 ? updatedAt : 0;
}

// A stored or synced profile, cleaned: { name, avatar, updatedAt, frame }.
export function readProfile(raw) {
  let p;
  try { p = (typeof raw === "string" ? JSON.parse(raw) : raw) || {}; } catch { p = {}; }
  return {
    name: String(p.name || "").trim().slice(0, 60),
    avatar: validAvatar(p.avatar) ? p.avatar : "",
    updatedAt: profileUpdatedAt(p.updatedAt),
    frame: profileFrame(p.frame),
  };
}

// The synced copy wins when it is newer, when this device has none, or when neither was ever edited.
export function shouldAdoptCloudProfile(remoteProfile, localProfile) {
  if (!remoteProfile) return false;
  const remoteUpdatedAt = profileUpdatedAt(remoteProfile.updatedAt);
  const localUpdatedAt = profileUpdatedAt(localProfile?.updatedAt);
  return !localProfile || remoteUpdatedAt > localUpdatedAt || (remoteUpdatedAt === 0 && localUpdatedAt === 0);
}

// Cloud edition: these view choices are stored with the records so every device looks the same
// (raw localStorage strings under state.prefs). Theme, font and language stay per device.
export const SYNCED_PREF_KEYS = ["life-ledger-web-today-cards-v4", "life-ledger-weather-city", "life-ledger-heatmap-palette", "life-ledger-freq-habit", "life-ledger-nav-order", "life-ledger-calendar-view",
  "life-ledger-wall-prefs", "life-ledger-wall-prefs-2", "life-ledger-wall-prefs-3", "life-ledger-photo-frames"];

// "Switch to sync mode": the address typed for your own deployment, or null when it is not a usable https
// address (plain http only for this computer; no user name or password in it).
export function cloudEditionUrl(text) {
  let url;
  try { url = new URL(String(text || "").trim()); } catch { return null; }
  const local = url.protocol === "http:" && ["localhost", "127.0.0.1"].includes(url.hostname);
  if (!(url.protocol === "https:" || local) || url.username || url.password) return null;
  return url;
}
