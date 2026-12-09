// Embed player: one work, for <iframe>s on other websites (embed.html?obra=<id>).
// Shows the poster with a play button; the video only loads after the click. Title and support link
// open the work on the site in a new tab (wallet links and dialogs are awkward inside an iframe).
import { T } from "./texts.js";
import { el } from "./dom.js";
import { loadCatalog, attachSources, siteBase, workPageUrl } from "./catalog.js";
import { createPlayer } from "./player.js";
import { trackViews } from "./stats.js";

const root = document.getElementById("embed");
const id = new URLSearchParams(location.search).get("obra");

async function start() {
  const catalog = await loadCatalog({ needWork: id });
  const work = catalog.works.find((w) => w.id === id);
  const home = siteBase() ?? "./";
  if (!work) {
    root.replaceChildren(el("p", { className: "err" }, T.embedNotFound, el("br"),
      el("a", { href: home, target: "_blank", rel: "noopener" }, T.embedWatchOn(T.appName))));
    return;
  }
  document.title = `${work.title} · ${T.appName}`;
  const page = workPageUrl(home, work);

  const video = el("video", { controls: true, playsInline: true, preload: "none" });
  const poster = el("img", { className: "poster", alt: work.title });
  const blur = el("img", { className: "blur", alt: "" });
  attachSources(poster, work.poster, catalog.blossomServers);
  poster.addEventListener("load", () => (blur.src = poster.src));
  const cover = el("button", { className: "cover", ariaLabel: `${T.watch}: ${work.title}` },
    blur, poster, el("span", { className: "play", ariaHidden: "true" }, "▶"));
  const bar = el("div", { className: "bar" },
    el("a", { className: "title", href: page, target: "_blank", rel: "noopener" },
      el("span", {}, work.title), el("small", {}, T.embedWatchOn(T.appName))),
    catalog.lightningAddress ? el("a", { className: "btn", href: page, target: "_blank", rel: "noopener" }, T.support) : null);
  root.replaceChildren(video, cover, bar);

  // The torrent mode needs a service worker, which browsers often refuse inside third-party iframes.
  const player = createPlayer(root, video, work, catalog, { p2p: false });
  trackViews(video, work, catalog.stats, false);
  video.addEventListener("allfailed", () => root.append(el("p", { className: "err" }, T.errorVideo)));
  cover.onclick = () => {
    cover.remove();
    player.load();
    player.show();
  };

  // The bar hides while playing and comes back on movement or pause.
  let timer;
  const wake = () => {
    root.classList.add("awake");
    clearTimeout(timer);
    timer = setTimeout(() => root.classList.remove("awake"), 2500);
  };
  video.addEventListener("play", () => { root.classList.add("playing"); wake(); });
  video.addEventListener("pause", () => root.classList.remove("playing"));
  for (const type of ["pointermove", "pointerdown"]) root.addEventListener(type, wake, { passive: true });
}

start();
