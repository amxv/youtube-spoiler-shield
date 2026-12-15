(() => {
  // Shared with content.css: quarantine unclassified cards until a title is available.
  const CARD = [
    "ytd-rich-item-renderer","ytd-video-renderer","ytd-compact-video-renderer","ytd-grid-video-renderer",
    "ytd-playlist-video-renderer","ytd-playlist-panel-video-renderer","ytd-reel-item-renderer",
    "ytd-reel-video-renderer:not([is-active])","yt-lockup-view-model","ytm-lockup-view-model",
    "ytm-video-with-context-renderer","ytm-compact-video-renderer","ytm-video-renderer",
    "ytm-shorts-lockup-view-model","ytm-shorts-lockup-view-model-v2","yt-shorts-lockup-view-model",
    "yt-shorts-lockup-view-model-v2","ytd-watch-card-compact-video-renderer",
    "ytd-universal-watch-card-renderer","ytd-watch-card-hero-video-renderer","ytd-movie-renderer",
    "ytd-channel-featured-video-renderer","ytd-compact-movie-renderer","ytd-radio-renderer",
    "ytd-playlist-renderer","ytd-grid-playlist-renderer","ytd-compact-playlist-renderer",
    ".ytp-videowall-still",".ytp-ce-video",".ytp-autonav-endscreen-upnext-container",".ytp-suggestion-link"
  ].join(",");
  const TITLE = [
    "#video-title","#video-title-link","#video-title-text",
    "#watch-card-title","ytd-watch-card-compact-video-renderer .title",
    ".ytMiniGameCardViewModelTitle","a.yt-lockup-metadata-view-model__title",
    ".yt-lockup-metadata-view-model__title",".ytLockupMetadataViewModelTitle",
    "yt-lockup-metadata-view-model h3","yt-lockup-metadata-view-model h3 a",
    ".shortsLockupViewModelHostMetadataTitle",".shortsLockupViewModelHostOutsideMetadataTitle",
    ".ytShortsLockupViewModelHostMetadataTitle",".ytShortsLockupViewModelHostOutsideMetadataTitle",
    "h3 a[href*='/shorts/']","h3 a[href*='/watch']","h3 a[href*='/live/']","h3[aria-label]","h4.media-item-headline",
    ".media-item-headline",".ytp-videowall-still-info-title",".ytp-ce-video-title",
    ".ytp-autonav-endscreen-upnext-title",".ytp-suggestion-title","#title.ytd-playlist-panel-video-renderer",
    "a[href*='/watch'][title]","a[href*='/shorts/'][title]"
  ].join(",");
  const ATTR = "data-yss-state";
  let cfg, matches = () => false, signature, fetching = false;
  let timer, queue = [], cursor = 0, overlay, guard = false, route = location.href;
  let activeRules = false;
  const SCAN_INTERVAL = 500, FRAME_BUDGET = 8, MAX_CARDS = 40;
  const root = () => document.documentElement;
  function titleOf(card) {
    // Film/artist knowledge panels use the channel-name widget for the entity title.
    if (card.matches("ytd-universal-watch-card-renderer")) {
      const heading = card.querySelector("ytd-watch-card-rich-header-renderer #channel-name #text, ytd-watch-card-rich-header-renderer #title");
      return heading?.textContent?.trim() || "";
    }
    for (const el of card.querySelectorAll(TITLE)) {
      const text = el.getAttribute("title") || el.textContent?.trim() || el.getAttribute("aria-label");
      if (text?.trim()) return text;
    }
    if (card.matches(".ytp-videowall-still,.ytp-ce-video,.ytp-suggestion-link")) return card.getAttribute("aria-label") || card.getAttribute("title") || "";
    // Shorts links sometimes supply the accessible title before text hydration.
    const link = card.querySelector("a[href*='/shorts/'][aria-label],a[href*='/watch'][aria-label]");
    return link?.getAttribute("aria-label") || "";
  }
  function mark(card, value) {
    if (card.getAttribute(ATTR) !== value) card.setAttribute(ATTR,value);
  }
  function classify(card) {
    if (!card.isConnected || !cfg) return;
    if (!cfg.enabled || !activeRules) {mark(card,"allow"); return;}
    // Never hide an entire rich grid item merely because it wraps a mixed shelf.
    if (card.matches("ytd-rich-item-renderer") && card.querySelectorAll(CARD).length > 1) {mark(card,"allow"); return;}
    const title = titleOf(card);
    if (title) mark(card,matches(title) ? "block" : "allow");
    else if (card.matches("ytd-rich-item-renderer") && card.querySelector("ytd-rich-shelf-renderer,ytd-post-renderer,ytd-rich-list-header-renderer")) mark(card,"allow");
    else mark(card,"allow");
  }
  function activeTitle() {
    if (location.pathname.startsWith("/shorts/")) {
      const active = document.querySelector("ytd-reel-video-renderer[is-active],ytd-reel-video-renderer[active],ytm-reel-video-renderer[is-active]");
      return active?.querySelector("h2,h1,#video-title,.ytShortsVideoTitleViewModelShortsVideoTitle,.ytShortsVideoTitleViewModelShortsVideoTitleText")?.textContent?.trim() || "";
    }
    if (location.pathname === "/watch") {
      const watch = document.querySelector("ytd-watch-flexy[video-id]");
      const id = new URL(location.href).searchParams.get("v");
      if (watch && id && watch.getAttribute("video-id") !== id) return "";
      return document.querySelector("ytd-watch-metadata h1 yt-formatted-string,ytd-watch-metadata h1,#watch-headline-title,ytm-watch h1")?.textContent?.trim() || "";
    }
    return "";
  }
  function checkPlayer() {
    const inPlayer = location.pathname === "/watch" || location.pathname.startsWith("/shorts/");
    const title = inPlayer ? activeTitle() : "";
    // Protect playback for positively identified blocked titles; do not block unrelated videos.
    guard = !!(cfg?.enabled && title && matches(title));
    if (root()?.hasAttribute("data-yss-player-block") !== guard) root()?.toggleAttribute("data-yss-player-block",guard);
    if (guard) {
      for (const video of document.querySelectorAll("video")) if (!video.paused) video.pause();
      if (!overlay && document.body) {
        overlay = document.createElement("div");
        overlay.id = "yss-player-notice";
        overlay.textContent = "Video hidden by Spoiler Shield. Use the extension toolbar to pause filtering.";
        document.body.append(overlay);
      }
    } else if (overlay) {overlay.remove(); overlay = null;}
  }
  // Never subscribe to the whole page's DOM mutation stream. YouTube emits
  // large cascades of mutations while hydrating and navigating. A bounded
  // macrotask scanner yields to the browser between small batches instead.
  function schedule(delay = 0, restart = false) {
    if (restart) {queue = []; cursor = 0;}
    if (timer !== undefined) clearTimeout(timer);
    timer = setTimeout(scan, delay);
  }
  function scan() {
    timer = undefined;
    if (!cfg || !root() || !cfg.enabled) return;
    if (document.hidden) {schedule(1500); return;}
    if (location.href !== route) {route = location.href; queue = []; cursor = 0;}
    if (!activeRules) {checkPlayer(); return;}
    if (cursor >= queue.length) {queue = Array.from(document.querySelectorAll(CARD)); cursor = 0;}
    const deadline = performance.now() + FRAME_BUDGET;
    let count = 0;
    while (cursor < queue.length && count < MAX_CARDS && (count === 0 || performance.now() < deadline)) {
      classify(queue[cursor++]); count++;
    }
    checkPlayer();
    if (cursor < queue.length) schedule(16);
    else {queue = []; cursor = 0; schedule(SCAN_INTERVAL);}
  }
  function apply(next) {
    if (!next || next.unavailable) return;
    const key = JSON.stringify([next.enabled,next.rules]);
    if (key === signature) return;
    signature = key; cfg = next; matches = ShieldRules.matcher(next.rules);
    activeRules = next.rules.some(r => r.active);
    root()?.setAttribute("data-yss-enabled",next.enabled ? "on" : "off");
    root()?.setAttribute("data-yss-filter",next.enabled && activeRules ? "on" : "off");
    if (!next.enabled || !activeRules) {checkPlayer(); if (timer !== undefined) clearTimeout(timer); timer = undefined; queue = []; cursor = 0;}
    else schedule(0,true);
  }
  async function refresh() {
    if (fetching) return;
    fetching = true;
    try {
      const next = await chrome.runtime.sendMessage({type:"config"});
      apply(next);
    } catch {} finally {fetching = false;}
  }
  chrome.storage.onChanged.addListener((changes, area) => {if (area === "local" && (changes.prefs || changes.lastRules)) refresh();});
  for (const event of ["yt-navigate-finish","popstate"]) document.addEventListener(event,() => {if (cfg?.enabled && activeRules) schedule(0,true);},true);
  document.addEventListener("play",e => {if (guard && e.target instanceof HTMLVideoElement) e.target.pause();},true);
  document.addEventListener("visibilitychange",() => {if (!document.hidden) {refresh(); if (cfg?.enabled && activeRules) schedule(0,true);}});
  // Prefer cached rules at startup; a dead service worker must never leave the
  // whole feed permanently quarantined.
  chrome.storage.local.get(["lastRules","prefs"]).then(({lastRules,prefs})=>{if (!cfg && lastRules) apply(ShieldRules.effective(lastRules,prefs));}).catch(()=>{});
  setTimeout(()=>{if (!cfg && root()) {root().setAttribute("data-yss-filter","off");}},2500);
  refresh(); setInterval(refresh,3000);
})();
