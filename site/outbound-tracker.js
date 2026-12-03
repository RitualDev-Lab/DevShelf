(() => {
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
    return (
      String(text || "catalog")
        .toLowerCase()
        .replace(/[^\w\s-]/g, "")
        .trim()
        .replace(/\s+/g, "-")
        .replace(/-+/g, "-")
        .slice(0, 120) || "catalog"
    );
  }

  function derivePageSlug() {
    var path = window.location.pathname || "/";
    var m = path.match(/\/(?:tools|alternatives|go)\/([^/.]+)(?:\.html)?$/i);
    if (m && m[1]) return slugify(m[1]);
    return "directory-home";
  }

  function persistLocal(payload) {
    try {
      var raw = localStorage.getItem(STORAGE_KEY);
      var data = raw ? JSON.parse(raw) : { counts: {} };
      if (!data.counts[payload.slug]) {
        data.counts[payload.slug] = {
          pageview: 0,
          outbound_click: 0,
          affiliate_click: 0,
          install_copy: 0,
        };
      }
      data.counts[payload.slug][payload.event] =
        (data.counts[payload.slug][payload.event] || 0) + 1;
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
      sourcePath: window.location.pathname || "/",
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
        window
          .fetch(endpoint, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: body,
            keepalive: true,
          })
          .catch(() => {});
      }
    } catch (e) {}
  }

  window.devshelfTrack = emit;

  // Record initial pageview cleanly
  emit("pageview", derivePageSlug(), document.title || "");

  document.addEventListener(
    "click",
    (ev) => {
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
          var affMatch = href.match(/\/go\/([^/.]+)\.html/i);
          emit("affiliate_click", affMatch ? affMatch[1] : itemSlug, itemName, href);
          return;
        }

        if (/^https?:\/\//i.test(href)) {
          try {
            var parsed = new URL(href);
            if (parsed.protocol !== "http:" && parsed.protocol !== "https:") return;
            if (parsed.hostname === window.location.hostname) return;
            if (
              parsed.hostname === "twitter.com" ||
              parsed.hostname.endsWith(".twitter.com") ||
              (parsed.hostname === "x.com" && parsed.pathname.startsWith("/intent"))
            )
              return;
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
          emit(
            "install_copy",
            target.getAttribute("data-tool-slug") || derivePageSlug(),
            document.title || "",
          );
        }
      }
    },
    { passive: true },
  );
})();
