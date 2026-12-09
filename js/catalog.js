// Loading the catalog and the media it points to. Shared by the main app (app.js) and the embed player (embed.js).
import { CONFIG } from "./config.js";
import { resolveSources } from "./blossom.js";

export const isNativeApp = window.Capacitor?.isNativePlatform?.() ?? false;

// Loads the first working source into <img>/<video>, moving on to the next one on error.
export function attachSources(media, blob, servers, onSource) {
  resolveSources(blob, servers).then((sources) => {
    let i = 0;
    const tryNext = () => {
      if (i >= sources.length) return media.dispatchEvent(new Event("allfailed"));
      const url = sources[i++];
      media.src = url;
      onSource?.(new URL(url).host);
    };
    media.addEventListener("error", tryNext);
    tryNext();
  });
}

// The app ships a copy of the catalog, but prefers the published one so that new works
// and Blossom hashes reach phones without a new APK. The signed copy on Nostr comes first;
// GitHub Pages is the backup.
const NOSTR_TIMEOUT_MS = 4000;
const REMOTE_CATALOG_URL = CONFIG.remoteCatalogUrl;
const REMOTE_TIMEOUT_MS = 5000;

async function fetchCatalog(url, timeoutMs) {
  const ctrl = new AbortController();
  const timer = timeoutMs && setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const res = await fetch(url, { cache: "no-cache", signal: ctrl.signal });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = await res.json();
    if (!Array.isArray(data.works)) throw new Error("invalid catalog");
    return data;
  } finally {
    clearTimeout(timer);
  }
}

// Relative fallback URLs (e.g. "posters/x.webp") must point to where the catalog came from.
function absolutizeFallbacks(data, baseUrl) {
  for (const work of data.works) {
    for (const blob of [work.video, work.video?.hls, work.poster]) {
      if (blob?.fallback) blob.fallback = blob.fallback.map((u) => new URL(u, baseUrl).href);
      if (blob?.torrent) blob.torrent = new URL(blob.torrent, baseUrl).href;
    }
  }
  return data;
}

async function fetchNostr() {
  // Loaded on demand so that a problem with the Nostr code never stops the app from opening.
  const { fetchNostrCatalog } = await import("./nostr-catalog.js");
  const { catalog: data, event, relays } = await fetchNostrCatalog(NOSTR_TIMEOUT_MS);
  console.info(`Catalog from Nostr (${new Date(event.created_at * 1000).toISOString()}, ${relays.join(", ")})`);
  return data;
}

// With { needWork: id } (embed player) the site's own catalog.json comes first, since it opens
// faster than asking the relays; Nostr is only asked when that work isn't in it.
export async function loadCatalog({ needWork } = {}) {
  // During development a test catalog can be chosen with ?catalogo=dev/<file>.json (localhost only;
  // the Capacitor app also runs on https://localhost).
  const testCatalog = new URLSearchParams(location.search).get("catalogo");
  const isLocal = ["localhost", "127.0.0.1"].includes(location.hostname);
  if (isLocal && testCatalog) {
    const url = new URL(testCatalog, location.href).href;
    return absolutizeFallbacks(await fetchCatalog(url), url);
  }
  const localUrl = new URL("catalog.json", location.href).href;
  if (needWork) {
    try {
      const data = await fetchCatalog(localUrl, REMOTE_TIMEOUT_MS);
      if (data.works.some((w) => w.id === needWork)) return absolutizeFallbacks(data, localUrl);
    } catch (e) {
      console.warn("Site catalog unavailable:", e);
    }
  }
  try {
    // Relative fallbacks ("posters/x.webp") point to the copies shipped with the app/site.
    return absolutizeFallbacks(await fetchNostr(), localUrl);
  } catch (e) {
    console.warn("Nostr catalog unavailable:", e);
  }
  if (isNativeApp && REMOTE_CATALOG_URL) {
    try {
      return absolutizeFallbacks(await fetchCatalog(REMOTE_CATALOG_URL, REMOTE_TIMEOUT_MS), REMOTE_CATALOG_URL);
    } catch (e) {
      console.warn("Remote catalog unavailable, using the bundled one:", e);
    }
  }
  return absolutizeFallbacks(await fetchCatalog(localUrl), localUrl);
}

// Public addresses used when sharing. The app runs on https://localhost, so it needs CONFIG.siteUrl;
// a website copy without it uses its own address. null = sharing unavailable.
export function siteBase() {
  if (CONFIG.siteUrl) return new URL("./", CONFIG.siteUrl).href;
  return isNativeApp ? null : new URL("./", location.href).href;
}
export const workPageUrl = (base, work) => `${base}obra/${encodeURIComponent(work.id)}/`;
export const embedUrl = (base, work) => `${base}embed.html?obra=${encodeURIComponent(work.id)}`;
