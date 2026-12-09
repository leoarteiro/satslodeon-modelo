// Share dialog: the work's own page (obra/<id>/, with a social preview), social networks and the embed code.
import { T } from "./texts.js";
import { el } from "./dom.js";
import { isNativeApp, siteBase, workPageUrl, embedUrl } from "./catalog.js";

export const canShare = () => siteBase() != null;

// Plain web links that open each network's "new post" screen with the link filled in.
const NETWORKS = [
  ["WhatsApp", (url, text) => `https://wa.me/?text=${encodeURIComponent(`${text} ${url}`)}`],
  ["Telegram", (url, text) => `https://t.me/share/url?url=${encodeURIComponent(url)}&text=${encodeURIComponent(text)}`],
  ["X", (url, text) => `https://x.com/intent/tweet?url=${encodeURIComponent(url)}&text=${encodeURIComponent(text)}`],
  ["Facebook", (url) => `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(url)}`],
  ["Bluesky", (url, text) => `https://bsky.app/intent/compose?text=${encodeURIComponent(`${text} ${url}`)}`],
  ["E-mail", (url, text) => `mailto:?subject=${encodeURIComponent(text)}&body=${encodeURIComponent(url)}`],
];

export function embedCode(src, work) {
  const title = `${work.title} · ${T.appName}`.replaceAll('"', "&quot;");
  return `<iframe src="${src}" title="${title}" style="width:100%;max-width:800px;aspect-ratio:16/9;border:0" ` +
    `allow="autoplay; fullscreen; picture-in-picture" allowfullscreen loading="lazy"></iframe>`;
}

async function copy(text, done) {
  await navigator.clipboard.writeText(text);
  done();
}

export function openShare(dialog, work, toast) {
  const base = siteBase();
  const url = workPageUrl(base, work);
  const text = T.shareText(work.title);
  const code = embedCode(embedUrl(base, work), work);
  // In the app, links without target open outside the WebView (Capacitor hands them to Android).
  const target = isNativeApp ? "_self" : "_blank";

  const link = el("input", { value: url, readOnly: true, onfocus: () => link.select() });
  const codeBox = el("textarea", { value: code, readOnly: true, rows: 4, onfocus: () => codeBox.select() });

  dialog.replaceChildren(...[
    el("h2", {}, T.shareTitle), el("p", {}, work.title),
    // The phone's own share sheet (Instagram, Signal, Nostr apps...). Not available in Android's WebView.
    navigator.share ? el("button", { className: "btn share-native", type: "button", onclick: () =>
      navigator.share({ title: work.title, text, url }).catch(() => {}) }, T.shareNative) : null,
    el("div", { className: "networks" }, ...NETWORKS.map(([name, make]) =>
      el("a", { className: "btn ghost", href: make(url, text), target, rel: "noopener" }, name))),
    el("label", {}, T.shareLink), link,
    el("button", { className: "btn ghost copy", type: "button", onclick: () => copy(url, () => toast(T.linkCopied)) }, T.copyLink),
    el("label", {}, T.embedLabel), codeBox,
    el("small", { className: "hint" }, T.embedHint),
    el("button", { className: "btn ghost copy", type: "button", onclick: () => copy(code, () => toast(T.codeCopied)) }, T.copyCode),
    el("div", { className: "actions" }, el("button", { className: "btn ghost", type: "button", onclick: () => dialog.close() }, T.close)),
  ].filter(Boolean));
  dialog.showModal();
}
