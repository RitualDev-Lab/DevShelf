import fs from "node:fs/promises";
import path from "node:path";
import type { DevShelfStateStore } from "./state-store.js";

export type AnalyticsEventType = "pageview" | "outbound_click" | "affiliate_click" | "install_copy";

export interface AnalyticsEventInput {
  event: AnalyticsEventType;
  slug: string;
  name?: string;
  targetUrl?: string;
  sourcePath?: string;
  timestamp?: string;
}

export interface ItemAnalyticsRecord {
  slug: string;
  name: string;
  pageviews: number;
  outboundClicks: number;
  affiliateClicks: number;
  installCopies: number;
  lastEventAt: string;
}

export interface AnalyticsState {
  items: Record<string, ItemAnalyticsRecord>;
  recentEvents: AnalyticsEventInput[];
  updatedAt: string;
}

const ALLOWED_EVENTS = new Set<AnalyticsEventType>([
  "pageview",
  "outbound_click",
  "affiliate_click",
  "install_copy",
]);

export function sanitizeSlug(raw: unknown): string {
  return String(raw || "")
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9_-]/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 120);
}

function sanitizeSafeTargetUrl(raw: unknown): string | undefined {
  if (typeof raw !== "string" || !raw.trim()) return undefined;
  const trimmed = raw.trim().slice(0, 500);
  if (trimmed.startsWith("/go/")) return trimmed;
  try {
    const u = new URL(trimmed);
    if (u.protocol === "http:" || u.protocol === "https:") return u.toString();
  } catch {
    // ignore malformed URL
  }
  return undefined;
}

export function validateAnalyticsEvent(payload: Record<string, unknown>): {
  valid: boolean;
  event?: AnalyticsEventInput;
  error?: string;
} {
  const event = String(payload.event || "").trim() as AnalyticsEventType;
  if (!ALLOWED_EVENTS.has(event)) {
    return {
      valid: false,
      error: "event must be one of: pageview, outbound_click, affiliate_click, install_copy",
    };
  }
  const slug = sanitizeSlug(payload.slug || payload.itemSlug || payload.name);
  if (!slug) {
    return { valid: false, error: "slug (or name) is required" };
  }
  return {
    valid: true,
    event: {
      event,
      slug,
      name: payload.name ? String(payload.name).trim().slice(0, 140) : undefined,
      targetUrl: sanitizeSafeTargetUrl(payload.targetUrl),
      sourcePath: payload.sourcePath ? String(payload.sourcePath).trim().slice(0, 200) : undefined,
      timestamp: new Date().toISOString(),
    },
  };
}

export async function recordAnalyticsEvent(
  stateStore: DevShelfStateStore,
  payload: Record<string, unknown>,
): Promise<{ accepted: boolean; record?: ItemAnalyticsRecord; error?: string }> {
  const check = validateAnalyticsEvent(payload);
  if (!check.valid || !check.event) {
    return { accepted: false, error: check.error };
  }
  const ev = check.event;
  const state = await stateStore.getJson<AnalyticsState>("outbound_analytics", {
    items: {},
    recentEvents: [],
    updatedAt: new Date().toISOString(),
  });

  const existing = state.items[ev.slug] || {
    slug: ev.slug,
    name: ev.name || ev.slug,
    pageviews: 0,
    outboundClicks: 0,
    affiliateClicks: 0,
    installCopies: 0,
    lastEventAt: ev.timestamp || new Date().toISOString(),
  };

  if (ev.name && existing.name === existing.slug) {
    existing.name = ev.name;
  }
  if (ev.event === "pageview") existing.pageviews += 1;
  else if (ev.event === "outbound_click") existing.outboundClicks += 1;
  else if (ev.event === "affiliate_click") existing.affiliateClicks += 1;
  else if (ev.event === "install_copy") existing.installCopies += 1;

  existing.lastEventAt = ev.timestamp || new Date().toISOString();
  state.items[ev.slug] = existing;
  state.recentEvents.unshift(ev);
  if (state.recentEvents.length > 200) {
    state.recentEvents.length = 200;
  }
  state.updatedAt = existing.lastEventAt;

  await stateStore.setJson("outbound_analytics", state);
  return { accepted: true, record: existing };
}

export async function getAnalyticsSummary(
  stateStore: DevShelfStateStore,
  slugFilter?: string,
): Promise<{
  totals: {
    pageviews: number;
    outboundClicks: number;
    affiliateClicks: number;
    installCopies: number;
    trackedItems: number;
  };
  items: ItemAnalyticsRecord[];
  updatedAt: string;
}> {
  const state = await stateStore.getJson<AnalyticsState>("outbound_analytics", {
    items: {},
    recentEvents: [],
    updatedAt: new Date().toISOString(),
  });

  let items = Object.values(state.items);
  if (slugFilter) {
    const clean = sanitizeSlug(slugFilter);
    items = items.filter((item) => item.slug === clean);
  }
  items.sort(
    (a, b) =>
      b.outboundClicks +
      b.affiliateClicks +
      b.installCopies -
      (a.outboundClicks + a.affiliateClicks + a.installCopies),
  );

  const totals = items.reduce(
    (acc, item) => {
      acc.pageviews += item.pageviews;
      acc.outboundClicks += item.outboundClicks;
      acc.affiliateClicks += item.affiliateClicks;
      acc.installCopies += item.installCopies;
      return acc;
    },
    {
      pageviews: 0,
      outboundClicks: 0,
      affiliateClicks: 0,
      installCopies: 0,
      trackedItems: items.length,
    },
  );

  return { totals, items, updatedAt: state.updatedAt };
}

export function buildOutboundTrackerScript(): string {
  return `(function () {
  if (typeof window === "undefined" || typeof document === "undefined") return;
  if (window.__DEVSHELF_TRACKER_READY) return;
  window.__DEVSHELF_TRACKER_READY = true;

  var STORAGE_KEY = "devshelf_analytics_v1";
  var endpoint = window.DEVSHELF_ANALYTICS_ENDPOINT || "";
  if (!endpoint) {
    try {
      endpoint = localStorage.getItem("devshelf_analytics_endpoint") || "";
    } catch (e) {}
  }

  function slugify(text) {
    return String(text || "catalog")
      .toLowerCase()
      .replace(/[^\\w\\s-]/g, "")
      .trim()
      .replace(/\\s+/g, "-")
      .replace(/-+/g, "-")
      .slice(0, 120) || "catalog";
  }

  function derivePageSlug() {
    var path = window.location.pathname || "/";
    var m = path.match(/\\/(?:tools|alternatives|go)\\/([^/.]+)(?:\\.html)?$/i);
    if (m && m[1]) return slugify(m[1]);
    return "directory-home";
  }

  function persistLocal(payload) {
    try {
      var raw = localStorage.getItem(STORAGE_KEY);
      var data = raw ? JSON.parse(raw) : { counts: {} };
      if (!data.counts[payload.slug]) {
        data.counts[payload.slug] = { pageview: 0, outbound_click: 0, affiliate_click: 0, install_copy: 0 };
      }
      data.counts[payload.slug][payload.event] = (data.counts[payload.slug][payload.event] || 0) + 1;
      data.updatedAt = new Date().toISOString();
      localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
    } catch (e) {}
  }

  function emit(event, slug, name, targetUrl) {
    var payload = {
      event: event,
      slug: slugify(slug),
      name: name ? String(name).slice(0, 140) : undefined,
      targetUrl: targetUrl ? String(targetUrl).slice(0, 500) : undefined,
      sourcePath: window.location.pathname || "/"
    };
    persistLocal(payload);
    if (!endpoint) return;
    var body = JSON.stringify(payload);
    try {
      if (navigator.sendBeacon) {
        var blob = new Blob([body], { type: "application/json" });
        if (navigator.sendBeacon(endpoint, blob)) return;
      }
      if (window.fetch) {
        window.fetch(endpoint, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: body,
          keepalive: true
        }).catch(function () {});
      }
    } catch (e) {}
  }

  window.devshelfTrack = emit;

  // Record initial pageview cleanly
  emit("pageview", derivePageSlug(), document.title || "");

  document.addEventListener("click", function (ev) {
    var target = ev.target && ev.target.closest ? ev.target.closest("a, button") : null;
    if (!target) return;

    if (target.tagName === "A") {
      var href = target.getAttribute("href") || "";
      if (!href || href.startsWith("#")) return;
      var card = target.closest("[data-tool-name], [data-tool-slug]");
      var itemName =
        target.getAttribute("data-tool-name") ||
        (card && card.getAttribute("data-tool-name")) ||
        target.textContent.trim();
      var itemSlug =
        target.getAttribute("data-tool-slug") ||
        (card && card.getAttribute("data-tool-slug")) ||
        derivePageSlug();

      if (href.indexOf("/go/") !== -1 || target.hasAttribute("data-affiliate")) {
        var affMatch = href.match(/\\/go\\/([^/.]+)\\.html/i);
        emit("affiliate_click", affMatch ? affMatch[1] : itemSlug, itemName, href);
        return;
      }

      if (/^https?:\\/\\//i.test(href)) {
        try {
          var parsed = new URL(href);
          if (parsed.protocol !== "http:" && parsed.protocol !== "https:") return;
          if (parsed.hostname === window.location.hostname) return;
          if (
            parsed.hostname === "twitter.com" ||
            parsed.hostname.endsWith(".twitter.com") ||
            (parsed.hostname === "x.com" && parsed.pathname.startsWith("/intent"))
          ) return;
          emit(
            "outbound_click",
            itemSlug !== "directory-home" ? itemSlug : slugify(itemName),
            itemName,
            href,
          );
        } catch (e) {}
      }
      return;
    }

    if (target.tagName === "BUTTON") {
      var isCopy =
        target.hasAttribute("data-copy") ||
        target.classList.contains("copy-btn") ||
        /copy/i.test(target.id || "");
      if (isCopy) {
        emit("install_copy", target.getAttribute("data-tool-slug") || derivePageSlug(), document.title || "");
      }
    }
  }, { passive: true });
})();
`;
}

export async function writeOutboundTrackerFile(siteDir: string): Promise<string> {
  const outPath = path.join(siteDir, "outbound-tracker.js");
  await fs.writeFile(outPath, buildOutboundTrackerScript(), "utf8");
  return outPath;
}
