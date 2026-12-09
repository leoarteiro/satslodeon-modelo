import { T } from "./texts.js";
import { CONFIG } from "./config.js";
import { el } from "./dom.js";
import { isNativeApp, loadCatalog, attachSources as attach } from "./catalog.js";
import { createPlayer } from "./player.js";
import { canShare, openShare } from "./share.js";
import { requestInvoice, hasWebLN, payWithWebLN } from "./lightning.js";
import { trackViews, fetchViews, countedSince } from "./stats.js";

const app = document.getElementById("app");
const dialog = document.getElementById("donate");
let catalog;

function toast(text) {
  const t = document.getElementById("toast");
  t.textContent = text;
  t.classList.add("show");
  setTimeout(() => t.classList.remove("show"), 2200);
}

const attachSources = (media, blob, onSource) => attach(media, blob, catalog.blossomServers, onSource);

// ---------- Home ----------

// Only the website offers the Android app (the catalog says which version and where it is).
function getAppBox() {
  const android = catalog.android;
  if (isNativeApp || !android) return null;
  return el("div", { className: "get-app" },
    el("b", {}, T.getAppTitle),
    el("a", { className: "btn", href: android.zapstore, target: "_blank", rel: "noopener" }, T.getAppZapstore),
    el("small", {}, T.getAppZapstoreDetail),
    el("a", { className: "footer-link", href: android.apk, download: `satslodeon-${android.version}.apk` }, T.getAppApk(android.version)));
}

function renderHome() {
  document.title = T.appName;
  const cards = catalog.works.map((work) => {
    const img = el("img", { alt: work.title, loading: "lazy" });
    attachSources(img, work.poster);
    return el("button", { className: "card", onclick: () => (location.hash = `#/assistir/${encodeURIComponent(work.id)}`) },
      el("div", { className: "poster" }, img, el("span", { className: "play", ariaHidden: "true" }, "▶")),
      el("div", { className: "info" }, el("b", {}, work.title), el("small", {}, work.description)));
  });

  const { raisedSats = 0, targetSats = 1, label = "" } = catalog.goal ?? {};
  const pct = Math.min(100, (raisedSats / targetSats) * 100);
  const bar = el("div", { className: "bar", role: "progressbar", ariaValueNow: String(raisedSats), ariaValueMax: String(targetSats) });
  bar.append(el("i", { style: `width:${pct}%` }));

  app.replaceChildren(el("div", { className: "home" },
    el("header", { className: "header" },
      el("h1", {}, CONFIG.logo[0], CONFIG.logo[1] ? el("span", {}, CONFIG.logo[1]) : null), el("p", {}, T.tagline)),
    CONFIG.notice ? el("div", { className: "notice" }, CONFIG.notice.title, el("small", {}, CONFIG.notice.detail)) : null,
    el("h2", { className: "section-title" }, T.productions),
    el("div", { className: "works" }, ...cards),
    getAppBox(),
    isNativeApp ? null : el("a", { className: "footer-link", href: "instalar.html" }, T.installDesktopLink),
    CONFIG.catalogNpub ? el("a", { className: "footer-link", href: "opiniao.html" }, T.feedbackLink) : null,
    CONFIG.publishWorkPage ? el("a", { className: "footer-link", href: CONFIG.publishWorkPage }, T.publishWorkLink) : null,
    el("a", { className: "footer-link", href: "regras.html" }, T.rulesLink),
    el("a", { className: "footer-link", href: "crie-o-seu.html" }, T.createOwnLink),
    // Without a Lightning Address there is nowhere to send support, so the goal bar is hidden.
    !catalog.lightningAddress || !catalog.goal ? null : el("div", { className: "goal" }, el("div", { className: "goal-inner" },
      el("p", {}, label), bar,
      el("div", { className: "row" },
        el("small", {}, T.raised(raisedSats, targetSats)),
        el("button", { className: "btn", onclick: openDonate }, T.support))))));
}

// ---------- Feed ----------

function renderFeed(startIndex) {
  const slides = catalog.works.map((work) => {
    const video = el("video", { controls: true, playsInline: true, preload: "none" });
    const src = el("div", { className: "src" });
    const views = el("div", { className: "views" });
    const slide = el("section", { className: "slide" }, video,
      el("div", { className: "overlay" },
        el("h2", {}, work.title), el("p", {}, work.description), views,
        el("div", { className: "buttons" },
          catalog.lightningAddress ? el("button", { className: "btn", onclick: openDonate }, T.support) : null,
          canShare() ? el("button", { className: "btn ghost", onclick: () => openShare(dialog, work, toast) }, T.share) : null),
        src));
    trackViews(video, work, catalog.stats, isNativeApp);
    // Shown once the slide is first loaded; hidden when the counter can't be reached.
    const showViews = async () => {
      const count = await fetchViews(work, catalog.stats);
      if (count != null) views.textContent = T.views(count, countedSince(work, catalog.stats));
    };
    video.addEventListener("allfailed", () => slide.append(el("div", { className: "err" }, T.errorVideo)));
    const player = createPlayer(slide, video, work, catalog, {
      onSource: (text, { downloadedMB } = {}) => {
        src.textContent = text;
        if (downloadedMB != null) src.dataset.mb = downloadedMB.toFixed(1); // for tests: total downloaded so far
      },
    });
    slide.load = () => {
      if (slide.loaded) return;
      slide.loaded = true;
      showViews();
      player.load();
    };
    slide.show = player.show;
    slide.hide = player.hide;
    slide.video = video;
    return slide;
  });

  const feed = el("div", { className: "feed" }, ...slides);
  const back = el("button", { className: "back", onclick: () => (location.hash = "#/") }, "← " + T.back);
  app.replaceChildren(feed, back);

  // While a video plays, the overlay (title, support button) and the back button fade out after
  // a few seconds without movement; moving the mouse, touching or pausing brings them back.
  let idleTimer;
  const wake = () => {
    feed.classList.remove("idle");
    clearTimeout(idleTimer);
    idleTimer = setTimeout(() => {
      if (slides.some((s) => !s.video.paused)) feed.classList.add("idle");
    }, 3000);
  };
  for (const type of ["pointermove", "pointerdown", "keydown", "scroll"]) feed.addEventListener(type, wake, { passive: true });
  for (const s of slides) for (const type of ["play", "pause"]) s.video.addEventListener(type, wake);

  const observer = new IntersectionObserver((entries) => {
    for (const { target, isIntersecting } of entries) {
      if (!isIntersecting) { target.hide(); continue; }
      target.load();
      const i = slides.indexOf(target);
      const work = catalog.works[i];
      history.replaceState(null, "", `#/assistir/${encodeURIComponent(work.id)}`);
      document.title = `${work.title} · ${T.appName}`;
      slides[i + 1]?.load(); // prefetch next work's metadata
      target.show();
    }
  }, { root: feed, threshold: 0.6 });
  // Jump to the chosen work only after layout, then start observing; otherwise the first
  // slide is seen as visible and starts playing (happened in the Android WebView).
  requestAnimationFrame(() => {
    feed.scrollTop = slides[startIndex]?.offsetTop ?? 0;
    slides.forEach((s) => observer.observe(s));
  });
  document.title = `${catalog.works[startIndex]?.title ?? ""} · ${T.appName}`;
}

// ---------- Donate ----------

const PRESETS = [100, 1000, 5000, 21000];

function openDonate() {
  let sats = 1000;
  const chips = PRESETS.map((v) => el("button", {
    type: "button", ariaPressed: String(v === sats),
    onclick: () => { sats = v; custom.value = ""; chips.forEach((c) => (c.ariaPressed = String(c === chipFor(v)))); },
  }, v.toLocaleString("pt-BR")));
  const chipFor = (v) => chips[PRESETS.indexOf(v)];
  const custom = el("input", { type: "number", min: "1", step: "1", inputMode: "numeric", placeholder: "ex.: 2100",
    oninput: () => { sats = parseInt(custom.value, 10) || 0; chips.forEach((c) => (c.ariaPressed = "false")); } });
  const name = el("input", { maxLength: 40, autocomplete: "nickname" });
  const message = el("input", { maxLength: 100 });
  const error = el("div", { className: "error", role: "alert" });
  const generate = el("button", { className: "btn", type: "button" }, T.generate);

  generate.onclick = async () => {
    error.textContent = "";
    generate.disabled = true;
    generate.textContent = T.generating;
    const comment = [name.value.trim(), message.value.trim()].filter(Boolean).join(": ");
    try {
      showInvoice(await requestInvoice(catalog.lightningAddress, sats, comment));
    } catch (e) {
      console.error(e);
      error.textContent = e instanceof RangeError ? e.message : T.errorInvoice;
      generate.disabled = false;
      generate.textContent = T.generate;
    }
  };

  dialog.replaceChildren(
    el("h2", {}, T.donateTitle), el("p", {}, T.donateIntro),
    el("div", { className: "chips" }, ...chips),
    el("label", {}, T.amount), custom,
    el("label", {}, T.name), name,
    el("label", {}, T.message), message,
    error,
    el("div", { className: "actions" },
      el("button", { className: "btn ghost", type: "button", onclick: () => dialog.close() }, T.close), generate));
  dialog.showModal();
}

function showInvoice(invoice) {
  const link = "lightning:" + invoice;
  const qr = el("a", { className: "qr", href: link, ariaLabel: T.openWallet });
  new QRCode(qr, { text: link.toUpperCase(), width: 520, height: 520, correctLevel: QRCode.CorrectLevel.L });
  const status = el("div", { role: "status" });

  const actions = [
    hasWebLN() && el("button", { className: "btn", type: "button", onclick: async () => {
      try { await payWithWebLN(invoice); status.className = "success"; status.textContent = T.paid; }
      catch (e) { status.className = "error"; status.textContent = e.message; }
    } }, T.payWebLN),
    el("a", { className: "btn ghost", href: link }, T.openWallet),
    el("button", { className: "btn ghost", type: "button", onclick: async () => {
      await navigator.clipboard.writeText(invoice); toast(T.copied);
    } }, T.copy),
    el("button", { className: "btn ghost", type: "button", onclick: openDonate }, T.newAmount),
    el("button", { className: "btn ghost", type: "button", onclick: () => dialog.close() }, T.close),
  ].filter(Boolean);

  dialog.replaceChildren(el("h2", {}, T.donateTitle), el("p", {}, T.scanOrTap), qr, status,
    el("div", { className: "actions" }, ...actions));
}

// ---------- Router ----------

// Links use the work's id (#/assistir/descarga), so they survive changes in the catalog order;
// old links by position (#/assistir/4) still open.
function route() {
  const match = location.hash.match(/^#\/assistir\/([^/?#]+)/);
  if (!match) return renderHome();
  const key = decodeURIComponent(match[1]);
  const index = catalog.works.findIndex((w) => w.id === key);
  if (index >= 0) renderFeed(index);
  else if (/^\d+$/.test(key) && catalog.works[Number(key)]) renderFeed(Number(key));
  else renderHome();
}

async function start() {
  catalog = await loadCatalog();
  window.addEventListener("hashchange", route);
  route();
  // Inside the Capacitor app the files are already local; the service worker is only for the website.
  if ("serviceWorker" in navigator && !isNativeApp) navigator.serviceWorker.register("sw.js").catch(() => {});
}

start();
