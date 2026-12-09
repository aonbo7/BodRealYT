/**
 * محرك رصد البث المباشر لمنصة Kick لحظيًا (https://kick.com/bodrealyt)
 * متوافق مع كل المتصفحات مع فشل ناعم (Fail-Soft) إذا حظر الشبكة أو Safari/AdBlock الطلب.
 */
(function (global) {
  function createKickMonitor(options) {
    const opts = options || {};
    const slug = (opts.slug || "bodrealyt").trim().toLowerCase();
    const channelUrl = opts.channelUrl || ("https://kick.com/" + slug);
    const pollIntervalMs = opts.pollIntervalMs || 60000;
    const onUpdate = opts.onUpdate;

    const endpoints = []
      .concat(opts.proxyUrl ? [opts.proxyUrl] : [])
      .concat([
        "https://kick.com/api/v2/channels/" + encodeURIComponent(slug),
        "https://kick.com/api/v1/channels/" + encodeURIComponent(slug),
      ]);

    let pollTimer = null;
    let lastCheckedAt = 0;
    let currentState = Object.assign(
      {
        channelSlug: slug,
        channelUrl: channelUrl,
        isLive: false,
        title: "",
        category: "",
        viewers: 0,
        thumbnail: "",
        followersCount: null,
        updatedAt: "",
        source: "fallback",
      },
      global.BOD_KICK_STATUS || {}
    );

    function extractThumbUrl(ls, data) {
      if (ls && ls.thumbnail) {
        if (typeof ls.thumbnail === "string") return ls.thumbnail;
        if (ls.thumbnail.url) return ls.thumbnail.url;
        if (ls.thumbnail.src) return ls.thumbnail.src;
      }
      if (data && data.banner_image) {
        if (typeof data.banner_image === "string") return data.banner_image;
        if (data.banner_image.url) return data.banner_image.url;
      }
      return "./assets/banner-strip.jpg";
    }

    function extractCategory(ls) {
      if (ls && Array.isArray(ls.categories) && ls.categories[0] && ls.categories[0].name) {
        return ls.categories[0].name;
      }
      if (ls && ls.category && ls.category.name) {
        return ls.category.name;
      }
      return "";
    }

    function parseKickPayload(data) {
      if (data && data.ok === true && Object.prototype.hasOwnProperty.call(data, "isLive")) {
        return {
          channelSlug: data.slug || slug,
          channelUrl: channelUrl,
          isLive: Boolean(data.isLive),
          title: data.title || "",
          category: data.isLive ? (data.category || "") : "",
          viewers: Number(data.viewers) || 0,
          thumbnail: "./assets/banner-strip.jpg",
          followersCount: data.followersCount != null ? Number(data.followersCount) : null,
          updatedAt: new Date().toISOString(),
          source: "api",
        };
      }
      const ls = data && data.livestream ? data.livestream : null;
      const isLive = Boolean(ls && ls.is_live !== false);
      const viewers = ls && typeof ls.viewer_count === "number" ? ls.viewer_count : 0;
      const followers = data && data.followers_count != null ? Number(data.followers_count) : null;

      return {
        channelSlug: (data && data.slug) || slug,
        channelUrl: channelUrl,
        isLive: isLive,
        title: (ls && ls.session_title) || "",
        category: isLive ? extractCategory(ls) : "",
        viewers: viewers,
        thumbnail: extractThumbUrl(ls, data),
        followersCount: Number.isFinite(followers) ? followers : null,
        updatedAt: new Date().toISOString(),
        source: "api",
      };
    }

    let previewModeApplied = false;

    function checkPreviewParam() {
      try {
        if (typeof URLSearchParams === "undefined") return false;
        const params = new URLSearchParams(window.location.search);
        const kickParam = params.get("kick");
        if (kickParam === "live") {
          if (previewModeApplied && currentState.source === "preview" && currentState.isLive) {
            return true;
          }
          const prevLive = currentState.isLive;
          previewModeApplied = true;
          currentState = {
            channelSlug: slug,
            channelUrl: channelUrl,
            isLive: true,
            title: "بث تجريبي — سوالف وقيمنق في المحطة JUST FOR FUN",
            category: "Just Chatting",
            viewers: 128,
            thumbnail: "./assets/banner-strip.jpg",
            followersCount: currentState.followersCount,
            updatedAt: new Date().toISOString(),
            source: "preview",
          };
          if (typeof onUpdate === "function") {
            onUpdate(currentState, !prevLive);
          }
          return true;
        }
        if (kickParam === "offline") {
          if (previewModeApplied && currentState.source === "preview" && !currentState.isLive) {
            return true;
          }
          previewModeApplied = true;
          currentState = {
            channelSlug: slug,
            channelUrl: channelUrl,
            isLive: false,
            title: "",
            category: "",
            viewers: 0,
            thumbnail: "./assets/banner-strip.jpg",
            followersCount: currentState.followersCount,
            updatedAt: new Date().toISOString(),
            source: "preview",
          };
          if (typeof onUpdate === "function") {
            onUpdate(currentState, false);
          }
          return true;
        }
      } catch (_) {}
      return false;
    }

    async function fetchJsonWithTimeout(url, timeoutMs) {
      if (typeof fetch !== "function") return null;
      let timerId = null;
      let controller = null;
      try {
        const fetchOpts = {
          method: "GET",
          mode: "cors",
          credentials: "omit",
          cache: "no-store",
        };
        if (typeof AbortController !== "undefined") {
          controller = new AbortController();
          fetchOpts.signal = controller.signal;
          timerId = window.setTimeout(() => {
            try { controller.abort(); } catch (_) {}
          }, timeoutMs);
        }
        const res = await fetch(url, fetchOpts);
        if (!res || !res.ok) return null;
        return await res.json();
      } catch (_) {
        return null;
      } finally {
        if (timerId) window.clearTimeout(timerId);
      }
    }

    async function refresh() {
      if (checkPreviewParam()) return currentState;
      lastCheckedAt = Date.now();

      for (let i = 0; i < endpoints.length; i += 1) {
        const data = await fetchJsonWithTimeout(endpoints[i], 8000);
        if (data && (data.slug || data.id || Object.prototype.hasOwnProperty.call(data, "livestream"))) {
          const wasLive = currentState.isLive;
          currentState = parseKickPayload(data);
          if (typeof onUpdate === "function") {
            onUpdate(currentState, !wasLive && currentState.isLive);
          }
          return currentState;
        }
      }

      if (typeof onUpdate === "function") {
        onUpdate(currentState, false);
      }
      return currentState;
    }

    function scheduleNext() {
      window.clearTimeout(pollTimer);
      if (document.hidden) return;
      pollTimer = window.setTimeout(async () => {
        if (!document.hidden) {
          await refresh();
        }
        scheduleNext();
      }, pollIntervalMs);
    }

    function start() {
      if (typeof onUpdate === "function") {
        onUpdate(currentState, false);
      }
      refresh().then(scheduleNext).catch(scheduleNext);

      document.addEventListener("visibilitychange", () => {
        if (document.hidden) {
          window.clearTimeout(pollTimer);
        } else {
          if (Date.now() - lastCheckedAt > 20000) {
            refresh();
          }
          scheduleNext();
        }
      });
    }

    return {
      start: start,
      refresh: refresh,
      getState: function () { return currentState; },
    };
  }

  global.BodKick = { createKickMonitor: createKickMonitor };
})(window);
