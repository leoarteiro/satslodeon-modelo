// Plays one work in a <video>: HLS for long films, torrent (P2P) for short ones, otherwise a plain file,
// falling back to the direct Blossom/fallback URLs when HLS or P2P can't start.
// Shared by the feed (app.js) and the embed player (embed.js).
import { T } from "./texts.js";
import { resolveSources } from "./blossom.js";
import { p2pSupported, playTorrent } from "./p2p.js";
import { playHls } from "./hls-player.js";
import { attachSources } from "./catalog.js";

// container: element that gets the "tap for sound" button; onSource(text, extra): where the video comes from.
// p2p: false skips the torrent mode (its service worker isn't reliable inside a third-party iframe).
export function createPlayer(container, video, work, catalog, { onSource, p2p = true } = {}) {
  const mode = work.video.hls ? "hls" : p2p && work.video.torrent && p2pSupported() ? "p2p" : "direct";
  let loaded = false;
  let fellBack = false;
  let session = null;
  let resumeAt;

  const loadDirect = () => {
    attachSources(video, work.video, catalog.blossomServers, (host) => onSource?.(T.source(host)));
    video.preload = "metadata";
  };

  return {
    load() {
      if (loaded) return;
      loaded = true;
      if (mode === "direct") loadDirect(); // HLS and P2P start only when visible (see show)
    },
    // HLS or P2P first; if it can't start in time, fall back to the direct Blossom/fallback URLs.
    async show() {
      if (mode === "direct" || fellBack) return playWithSoundFallback(container, video);
      try {
        if (mode === "hls") {
          session = await playHls(video, work.video.hls, catalog.blossomServers, {
            startAt: resumeAt,
            onStats: ({ height, host, p2pShare }) => onSource?.(T.sourceHls(height, host, p2pShare)),
          });
        } else {
          const mirrors = await resolveSources({ ...work.video, fallback: [] }, catalog.blossomServers);
          session = await playTorrent(video, work.video, mirrors,
            ({ peers, peerShare, downloadedMB }) => onSource?.(T.sourceP2P(peers, peerShare), { downloadedMB }));
          if (resumeAt) video.currentTime = resumeAt; // streamTo restarts the file; continue where we left
        }
      } catch (e) {
        console.warn(`${mode.toUpperCase()} unavailable, using direct sources:`, e);
        fellBack = true;
        loadDirect();
      }
      playWithSoundFallback(container, video);
    },
    hide() {
      video.pause();
      if (session) resumeAt = video.currentTime;
      session?.stop();
      session = null;
    },
  };
}

// Browsers block autoplay with sound outside a user gesture; fall back to muted.
async function playWithSoundFallback(container, video) {
  try {
    await video.play();
  } catch {
    video.muted = true;
    try { await video.play(); } catch { return; }
    if (container.querySelector(".unmute")) return;
    const unmute = Object.assign(document.createElement("button"), {
      className: "unmute", textContent: T.tapForSound, onclick: () => { video.muted = false; unmute.remove(); },
    });
    container.append(unmute);
  }
}
