/**
 * المنسّق الرئيسي لتجربة محطة Bod Real
 */
(function (global) {
  const STORAGE_WEATHER_KEY = "bodreal_weather_v2";
  const STORAGE_VOLUME_KEY = "bodreal_volume_v1";
  const STORAGE_EGGS_KEY = "bodreal_eggs_v2";

  function showToast(toastEl, message) {
    if (!toastEl) return;
    toastEl.textContent = message;
    toastEl.classList.add("is-visible");
    window.clearTimeout(showToast._timer);
    showToast._timer = window.setTimeout(() => {
      toastEl.classList.remove("is-visible");
    }, 2400);
  }

  function safeGetStorage(key) {
    try { return localStorage.getItem(key); } catch (_) { return null; }
  }

  function safeSetStorage(key, value) {
    try { localStorage.setItem(key, value); } catch (_) {}
  }

  async function copyText(text) {
    if (navigator.clipboard && typeof navigator.clipboard.writeText === "function") {
      try {
        await navigator.clipboard.writeText(text);
        return;
      } catch (_) {}
    }
    const temp = document.createElement("textarea");
    temp.value = text;
    temp.setAttribute("readonly", "");
    temp.style.position = "fixed";
    temp.style.top = "0";
    temp.style.left = "-9999px";
    temp.style.fontSize = "16px";
    temp.style.opacity = "0";
    document.body.appendChild(temp);
    try {
      temp.focus({ preventScroll: true });
    } catch (_) {
      temp.focus();
    }
    temp.select();
    try {
      temp.setSelectionRange(0, text.length);
    } catch (_) {}
    let ok = false;
    try {
      ok = document.execCommand("copy");
    } catch (_) {
      ok = false;
    }
    document.body.removeChild(temp);
    if (!ok) {
      throw new Error("Copy failed");
    }
  }

  function parseTimestampSafe(raw) {
    if (!raw) return "";
    const str = String(raw).trim();
    if (/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/.test(str)) {
      return str.replace(" ", "T") + "Z";
    }
    return str;
  }

  function formatRelativeArabicDate(isoDate) {
    if (!isoDate) return "";
    const parsed = new Date(parseTimestampSafe(isoDate));
    if (Number.isNaN(parsed.getTime())) return "";
    const diffSec = Math.round((parsed.getTime() - Date.now()) / 1000);
    const absSec = Math.abs(diffSec);

    if (typeof Intl !== "undefined" && Intl.RelativeTimeFormat) {
      const rtf = new Intl.RelativeTimeFormat("ar", { numeric: "auto" });
      if (absSec < 3600) return rtf.format(Math.round(diffSec / 60), "minute");
      if (absSec < 86400) return rtf.format(Math.round(diffSec / 3600), "hour");
      if (absSec < 2592000) return rtf.format(Math.round(diffSec / 86400), "day");
      return rtf.format(Math.round(diffSec / 2592000), "month");
    }
    return parsed.toLocaleDateString("ar");
  }

  function formatCompactNumber(num) {
    if (typeof num !== "number" || !Number.isFinite(num)) return "";
    try {
      return new Intl.NumberFormat("en-US").format(num);
    } catch (_) {
      return String(num);
    }
  }

  function formatShortDuration(ms) {
    if (typeof ms !== "number" || !Number.isFinite(ms) || ms <= 0) return "";
    const totalMin = Math.max(1, Math.round(ms / 60000));
    const hours = Math.floor(totalMin / 60);
    const mins = totalMin % 60;
    if (hours > 0 && mins > 0) return hours + "س " + mins + "د";
    if (hours > 0) return hours + " س";
    return mins + " د";
  }

  let selectedYoutubeVideo = global.BOD_LATEST_VIDEO || null;

  function getCleanStationUrl(fallbackUrl) {
    const href = window.location.href;
    if (!href.startsWith("http")) return fallbackUrl;
    try {
      const u = new URL(href);
      ["obs", "kick", "target", "modal", "weather", "egg"].forEach((k) => u.searchParams.delete(k));
      return u.toString();
    } catch (_) {
      return href;
    }
  }

  function initOBSWidgetMode(config) {
    const params = new URLSearchParams(window.location.search);
    const obsMode = params.get("obs");
    if (obsMode === "scene") {
      document.body.classList.add("is-obs-scene");
      return false;
    }
    if (obsMode !== "qr" && obsMode !== "live") return false;

    document.body.classList.add("is-obs-mode");
    const widgetEl = document.getElementById("obs-qr-widget");
    const obsCanvas = document.getElementById("obs-qr-canvas");
    const brandEl = document.getElementById("obs-widget-brand");
    const labelEl = document.getElementById("obs-widget-label");
    const subEl = document.getElementById("obs-widget-sub");
    const liveBadge = document.getElementById("obs-live-badge");
    const liveStatusText = document.getElementById("obs-live-status-text");

    const targetKey = (params.get("target") || "page").toLowerCase();
    const route = targetKey !== "page" && config.routes ? config.routes[targetKey] : null;
    const stationFallback = config.profile.stationUrl || "https://aonbo7.github.io/BodRealYT/";
    const targetUrl = route && route.url ? route.url : getCleanStationUrl(stationFallback);

    if (brandEl && route) {
      brandEl.textContent = "Bod Real — " + route.title;
    }
    if (labelEl) {
      labelEl.textContent = route ? ("امسح لفتح " + route.title) : "امسح الباركود لكل الروابط";
    }
    if (obsCanvas && global.BodQR) {
      global.BodQR.renderQRToCanvas(obsCanvas, targetUrl, { size: 220 });
    }

    if (obsMode === "live" && liveBadge && global.BodKick) {
      liveBadge.hidden = false;
      const kickUrl = (config.routes.kick && config.routes.kick.url) || "https://kick.com/bodrealyt";
      if (obsCanvas && global.BodQR && !route) {
        global.BodQR.renderQRToCanvas(obsCanvas, kickUrl, { size: 220 });
      }
      const monitor = global.BodKick.createKickMonitor({
        slug: "bodrealyt",
        channelUrl: kickUrl,
        pollIntervalMs: 45000,
        onUpdate: function (state) {
          const isLive = Boolean(state && state.isLive);
          if (widgetEl) widgetEl.classList.toggle("is-kick-live", isLive);
          if (liveStatusText) {
            if (isLive) {
              liveStatusText.textContent = state.viewers > 0
                ? ("مباشر • " + formatCompactNumber(state.viewers) + " مشاهد")
                : "مباشر على Kick";
            } else {
              liveStatusText.textContent = "في انتظار البث";
            }
          }
          if (labelEl) {
            labelEl.textContent = isLive ? "شاهد البث المباشر الآن" : "kick.com/bodrealyt";
          }
          if (subEl) {
            if (isLive && state.title) {
              subEl.textContent = state.title;
              subEl.hidden = false;
            } else {
              subEl.hidden = true;
            }
          }
        },
      });
      monitor.start();
    }

    return true;
  }

  function startStationClock(clockEl, periodEl, mascot) {
    const update = () => {
      const now = new Date();
      if (clockEl) {
        const hh = String(now.getHours()).padStart(2, "0");
        const mm = String(now.getMinutes()).padStart(2, "0");
        clockEl.textContent = hh + ":" + mm;
      }
      if (mascot) {
        document.documentElement.dataset.period = mascot.getTimePeriodKey();
        if (periodEl) {
          periodEl.textContent = mascot.getTimePeriodLabel();
        }
      }
    };
    update();
    window.setInterval(update, 10000);
  }

  const DEFAULT_DOC_TITLE = document.title;

  function renderStatusPill(options) {
    const existing = document.getElementById("stream-status-pill");
    if (!existing) return;

    const opts = options || {};
    const wantLink = Boolean(opts.isLive && opts.href);
    const targetTag = wantLink ? "A" : "SPAN";
    let pill = existing;

    if (existing.tagName !== targetTag) {
      const replacement = document.createElement(wantLink ? "a" : "span");
      replacement.id = "stream-status-pill";
      existing.replaceWith(replacement);
      pill = replacement;
    }

    pill.className = "stream-status-pill" +
      (opts.isLive ? " is-live" : "") +
      (opts.isKickLive ? " is-kick-live" : "");

    if (wantLink) {
      pill.setAttribute("href", opts.href);
      pill.setAttribute("target", "_blank");
      pill.setAttribute("rel", "noopener noreferrer");
    } else {
      pill.removeAttribute("href");
      pill.removeAttribute("target");
      pill.removeAttribute("rel");
    }

    pill.innerHTML = "";
    const dot = document.createElement("span");
    dot.className = "dot-live";
    dot.setAttribute("aria-hidden", "true");
    pill.appendChild(dot);

    const textEl = document.createElement("span");
    textEl.id = "stream-status-text";
    textEl.textContent = opts.text || "في انتظار البث القادم";
    pill.appendChild(textEl);

    if (opts.viewerCount > 0) {
      pill.appendChild(document.createTextNode(" "));
      const badge = document.createElement("span");
      badge.className = "stream-viewer-badge";
      badge.textContent = formatCompactNumber(opts.viewerCount) + " مشاهد";
      pill.appendChild(badge);
    }
  }

  function updateKickControls(isAvailable, channelUrl, kickRoute) {
    const existing = document.getElementById("kick-primary-cta");
    if (existing) {
      const targetTag = isAvailable ? "A" : "BUTTON";
      let ctaBtn = existing;

      if (existing.tagName !== targetTag) {
        const replacement = document.createElement(isAvailable ? "a" : "button");
        replacement.id = "kick-primary-cta";
        existing.replaceWith(replacement);
        ctaBtn = replacement;
      }

      if (isAvailable) {
        ctaBtn.className = "route-cta route-cta--kick";
        ctaBtn.removeAttribute("type");
        ctaBtn.removeAttribute("disabled");
        ctaBtn.removeAttribute("aria-disabled");
        ctaBtn.setAttribute("href", channelUrl);
        ctaBtn.setAttribute("target", "_blank");
        ctaBtn.setAttribute("rel", "noopener noreferrer");
        ctaBtn.innerHTML = "";
        const label = document.createElement("span");
        label.setAttribute("data-route-cta", "");
        label.textContent = (kickRoute && kickRoute.cta) || "ادخل البث الآن";
        ctaBtn.appendChild(label);
        ctaBtn.insertAdjacentHTML(
          "beforeend",
          '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M17 17 7 7M7 16V7h9" /></svg>'
        );
      } else {
        ctaBtn.className = "route-cta route-cta--offline";
        ctaBtn.setAttribute("type", "button");
        ctaBtn.setAttribute("disabled", "");
        ctaBtn.setAttribute("aria-disabled", "true");
        ctaBtn.removeAttribute("href");
        ctaBtn.removeAttribute("target");
        ctaBtn.removeAttribute("rel");
        ctaBtn.innerHTML = "";
        const label = document.createElement("span");
        label.setAttribute("data-route-cta", "");
        label.textContent = (kickRoute && kickRoute.offlineCta) || "البث أوفلاين حاليًا";
        ctaBtn.appendChild(label);
        ctaBtn.insertAdjacentHTML(
          "beforeend",
          '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9" /><line x1="9" y1="9" x2="15" y2="15" /></svg>'
        );
      }
    }

    const quickLink = document.getElementById("kick-quick-link");
    if (quickLink) {
      quickLink.classList.toggle("is-kick-live", isAvailable);
      quickLink.classList.toggle("is-kick-offline", !isAvailable);
      if (isAvailable) {
        quickLink.setAttribute("href", channelUrl);
        quickLink.setAttribute("target", "_blank");
        quickLink.setAttribute("rel", "noopener noreferrer");
        quickLink.removeAttribute("role");
        quickLink.removeAttribute("tabindex");
        quickLink.removeAttribute("aria-disabled");
        quickLink.title = "Kick — بث مباشر الآن";
      } else {
        quickLink.removeAttribute("href");
        quickLink.removeAttribute("target");
        quickLink.removeAttribute("rel");
        quickLink.setAttribute("role", "button");
        quickLink.setAttribute("tabindex", "0");
        quickLink.setAttribute("aria-disabled", "true");
        quickLink.title = "Kick — البث أوفلاين حاليًا";
      }
    }
  }

  function applyStreamStatus(profile, kickRoute) {
    const isLive = profile.streamStatus === "live";
    const hudDot = document.getElementById("hud-status-dot");

    if (hudDot) {
      hudDot.classList.toggle("is-live", isLive);
      hudDot.classList.remove("is-kick-live");
    }
    renderStatusPill({
      isLive: isLive,
      isKickLive: false,
      href: profile.streamUrl,
      text: isLive ? "بث مباشر الآن" : (profile.streamStatusText || "في انتظار البث القادم"),
      viewerCount: 0,
    });
    updateKickControls(isLive, profile.streamUrl || "https://kick.com/bodrealyt", kickRoute);
  }

  function applyKickLiveStatus(state, profile, kickRoute) {
    if (!state) return;
    const isKickLive = Boolean(state.isLive);
    const manualLive = Boolean(profile && profile.streamStatus === "live");
    const isAvailable = isKickLive || manualLive;
    const hudDot = document.getElementById("hud-status-dot");

    if (hudDot) {
      hudDot.classList.toggle("is-kick-live", isKickLive);
      hudDot.classList.toggle("is-live", isAvailable);
    }

    if (isKickLive) {
      renderStatusPill({
        isLive: true,
        isKickLive: true,
        href: state.channelUrl || (kickRoute && kickRoute.url) || "https://kick.com/bodrealyt",
        text: "بث مباشر الآن على Kick",
        viewerCount: state.viewers || 0,
      });
      document.title = "مباشر الآن على Kick | " + (profile ? profile.name : "Bod Real");
    } else {
      renderStatusPill({
        isLive: manualLive,
        isKickLive: false,
        href: profile ? profile.streamUrl : "https://kick.com/bodrealyt",
        text: manualLive ? "بث مباشر الآن" : ((profile && profile.streamStatusText) || "في انتظار البث القادم"),
        viewerCount: 0,
      });
      document.title = DEFAULT_DOC_TITLE;
    }

    const card = document.getElementById("kick-route-card");
    const standbyScreen = document.getElementById("kick-standby-screen");
    const previewLink = document.getElementById("kick-live-preview");
    const previewImg = document.getElementById("kick-live-img");
    const catPill = document.getElementById("kick-category-pill");
    const viewersPill = document.getElementById("kick-viewers-pill");
    const overlayViewers = document.getElementById("kick-overlay-viewers");
    const statusTag = document.getElementById("kick-status-tag");
    const liveChip = document.getElementById("kick-live-chip");
    const descEl = document.getElementById("kick-route-desc");
    const channelUrl = state.channelUrl || (kickRoute && kickRoute.url) || "https://kick.com/bodrealyt";

    if (card) {
      card.classList.toggle("is-kick-live", isAvailable);
      card.classList.toggle("is-kick-offline", !isAvailable);
    }
    document.body.classList.toggle("is-kick-live-world", isAvailable);
    document.documentElement.classList.toggle("is-kick-live-world", isAvailable);

    const mobileJump = document.getElementById("mobile-primary-jump");
    const mobileJumpText = document.getElementById("mobile-primary-jump-text");
    if (mobileJump && mobileJumpText) {
      mobileJump.classList.toggle("is-kick-live", isAvailable);
      if (isAvailable) {
        mobileJump.setAttribute("href", channelUrl);
        mobileJump.setAttribute("target", "_blank");
        mobileJump.setAttribute("rel", "noopener noreferrer");
        mobileJumpText.textContent = "ادخل البث المباشر";
      } else {
        mobileJump.setAttribute("href", "#yt-route-card");
        mobileJump.removeAttribute("target");
        mobileJump.removeAttribute("rel");
        mobileJumpText.textContent = "أحدث مقطع يوتيوب";
      }
    }

    if (standbyScreen) {
      standbyScreen.hidden = isKickLive;
    }
    if (previewLink) {
      previewLink.hidden = !isKickLive;
      previewLink.setAttribute("href", channelUrl);
    }
    if (previewImg && isKickLive) {
      const targetSrc = state.thumbnail || "./assets/banner-strip.jpg";
      if (previewImg.getAttribute("src") !== targetSrc) {
        previewImg.onerror = function () {
          previewImg.onerror = null;
          previewImg.setAttribute("src", "./assets/banner-strip.jpg");
        };
        previewImg.setAttribute("src", targetSrc);
      }
      previewImg.setAttribute("alt", state.title ? ("بث Kick: " + state.title) : "بث بود المباشر على Kick");
    }

    if (catPill) {
      if (state.category) {
        catPill.textContent = state.category;
        catPill.hidden = false;
      } else {
        catPill.hidden = true;
      }
    }

    const viewerText = state.viewers > 0 ? (formatCompactNumber(state.viewers) + " مشاهد") : "مباشر";
    if (viewersPill) {
      if (isKickLive) {
        viewersPill.textContent = state.viewers > 0 ? viewerText : "مباشر الآن";
        viewersPill.hidden = false;
      } else if (state.followersCount != null && state.followersCount > 0) {
        viewersPill.textContent = formatCompactNumber(state.followersCount) + " متابع";
        viewersPill.hidden = false;
      } else {
        viewersPill.hidden = true;
      }
    }
    if (overlayViewers) {
      overlayViewers.textContent = viewerText;
      overlayViewers.hidden = !isKickLive || state.viewers <= 0;
    }

    if (statusTag) {
      statusTag.classList.toggle("is-kick-live", isAvailable);
      statusTag.classList.toggle("is-kick-offline", !isAvailable);
      if (isAvailable) {
        statusTag.textContent = "مباشر الآن";
      } else {
        statusTag.textContent = "أوفلاين حاليًا";
      }
    }

    if (liveChip) {
      liveChip.hidden = !isAvailable;
    }

    if (descEl) {
      if (isKickLive && state.title) {
        descEl.textContent = state.title;
      } else if (!isAvailable) {
        descEl.textContent = "البث متوقف حاليًا — أول ما يبدأ البث المباشر يتفعّل زر الدخول";
      } else {
        descEl.textContent = (kickRoute && kickRoute.subtitle) || "بثوث مباشرة وألعاب وسوالف مع الشات";
      }
    }

    updateKickControls(isAvailable, channelUrl, kickRoute);
    updateStationBoard(state, null);
  }

  function updateShowcaseCount(routes) {
    const countEl = document.getElementById("showcase-count");
    if (!countEl || !routes) return;
    const list = Object.keys(routes).map((k) => routes[k]);
    const activeCount = list.filter((r) => r && r.status === "active").length;
    const soonCount = list.filter((r) => r && r.status === "coming_soon").length;
    if (soonCount > 0) {
      countEl.textContent = activeCount + " نشطة • " + soonCount + " قريبًا";
    } else {
      countEl.textContent = list.length + " وجهات";
    }
  }

  function updateStationBoard(kickLiveState, kickAnalyticsData) {
    const statsRoot = global.BOD_CHANNEL_STATS || {};
    const ytStats = statsRoot.youtube || {};
    const snapKick = statsRoot.kick || {};

    const ytSubsEl = document.getElementById("board-yt-subs");
    const ytViewsEl = document.getElementById("board-yt-views");
    const kickFolEl = document.getElementById("board-kick-followers");
    const kickStateEl = document.getElementById("board-kick-state");
    const badgeEl = document.getElementById("board-status-badge");

    if (ytSubsEl) {
      ytSubsEl.textContent = ytStats.subscribers != null ? formatCompactNumber(ytStats.subscribers) : "—";
    }
    if (ytViewsEl) {
      ytViewsEl.textContent = ytStats.totalViews != null
        ? formatCompactNumber(ytStats.totalViews) + " مشاهدة"
        : "القناة الرسمية";
    }

    const followers = kickAnalyticsData && kickAnalyticsData.followersCount != null
      ? kickAnalyticsData.followersCount
      : (kickLiveState && kickLiveState.followersCount != null
        ? kickLiveState.followersCount
        : snapKick.followersCount);
    const isLive = Boolean(kickLiveState && kickLiveState.isLive);

    if (kickFolEl) {
      kickFolEl.textContent = followers != null ? formatCompactNumber(followers) : "—";
    }
    const stationBoardEl = document.getElementById("station-board");
    if (stationBoardEl) {
      stationBoardEl.classList.toggle("is-live", isLive);
    }
    if (badgeEl) {
      badgeEl.classList.toggle("is-live", isLive);
      badgeEl.textContent = isLive ? "LIVE" : "محدّث";
    }

    const vods = (kickAnalyticsData && Array.isArray(kickAnalyticsData.recentVods) && kickAnalyticsData.recentVods) ||
      (Array.isArray(snapKick.recentVods) ? snapKick.recentVods : []);
    const latestVod = vods.length > 0 ? vods[0] : null;

    if (kickStateEl) {
      if (isLive) {
        kickStateEl.textContent = kickLiveState.viewers > 0
          ? formatCompactNumber(kickLiveState.viewers) + " مشاهد الآن"
          : "بث مباشر الآن";
      } else if (latestVod && latestVod.createdAt) {
        const relVod = formatRelativeArabicDate(parseTimestampSafe(latestVod.createdAt));
        kickStateEl.textContent = relVod ? "آخر بث " + relVod : "أوفلاين حاليًا";
      } else {
        kickStateEl.textContent = "أوفلاين حاليًا";
      }
    }

    const lastVodBtn = document.getElementById("kick-last-vod");
    const lastVodTitle = document.getElementById("kick-last-vod-title");
    const lastVodMeta = document.getElementById("kick-last-vod-meta");
    if (lastVodBtn) {
      if (!isLive && latestVod) {
        lastVodBtn.hidden = false;
        if (lastVodTitle) lastVodTitle.textContent = latestVod.title || "بث مباشر سابق";
        if (lastVodMeta) {
          const parts = [];
          if (latestVod.durationMs > 0) parts.push(formatShortDuration(latestVod.durationMs));
          if (latestVod.views > 0) parts.push(formatCompactNumber(latestVod.views) + " مشاهدة");
          lastVodMeta.textContent = parts.join(" · ");
        }
      } else {
        lastVodBtn.hidden = true;
      }
    }
  }

  function activateDiscordRoute(discord) {
    const discordContainer = document.getElementById("discord-route-card");
    const trigger = document.getElementById("discord-soon-btn");
    const notice = document.getElementById("discord-soon-notice");
    if (!discordContainer || !trigger || !discord.url) return;

    if (notice) notice.hidden = true;

    const link = document.createElement("a");
    link.className = "bento-soon-trigger";
    link.href = discord.url;
    link.target = "_blank";
    link.rel = "noopener noreferrer";
    link.innerHTML = trigger.innerHTML;

    const badge = link.querySelector(".soon-badge");
    if (badge) {
      badge.innerHTML =
        '<span>دخول السيرفر</span><svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M17 17 7 7M7 16V7h9"/></svg>';
    }
    discordContainer.classList.remove("card-soon");
    discordContainer.classList.add("card-discord-active");
    trigger.replaceWith(link);

    const quickNav = document.getElementById("quick-socials");
    if (quickNav && !quickNav.querySelector('[data-quick-id="discord"]')) {
      const quickLink = document.createElement("a");
      quickLink.className = "quick-social-link";
      quickLink.setAttribute("data-quick-id", "discord");
      quickLink.href = discord.url;
      quickLink.target = "_blank";
      quickLink.rel = "noopener noreferrer";
      quickLink.setAttribute("aria-label", "Discord");
      quickLink.title = "Discord";
      quickLink.innerHTML =
        '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M20.32 4.37a19.8 19.8 0 0 0-4.9-1.52.07.07 0 0 0-.08.04c-.21.38-.45.87-.61 1.25a18.27 18.27 0 0 0-5.46 0c-.16-.38-.41-.87-.62-1.25a.07.07 0 0 0-.08-.04 19.74 19.74 0 0 0-4.9 1.52.07.07 0 0 0-.03.03C.53 9.05-.32 13.58.1 18.06a.08.08 0 0 0 .03.05 19.9 19.9 0 0 0 5.99 3.03.08.08 0 0 0 .08-.03c.46-.63.87-1.3 1.23-2a.07.07 0 0 0-.04-.1 13.1 13.1 0 0 1-1.87-.89.08.08 0 0 1-.01-.13c.13-.09.25-.19.37-.29a.07.07 0 0 1 .08-.01c3.93 1.79 8.18 1.79 12.06 0a.07.07 0 0 1 .08.01c.12.1.24.2.37.29a.08.08 0 0 1-.01.13c-.6.35-1.22.65-1.87.89a.08.08 0 0 0-.04.1c.36.7.77 1.37 1.23 2a.08.08 0 0 0 .08.03 19.83 19.83 0 0 0 6-3.03.08.08 0 0 0 .03-.05c.5-5.18-.84-9.67-3.55-13.66a.06.06 0 0 0-.03-.03ZM8.02 15.33c-1.18 0-2.16-1.08-2.16-2.42 0-1.33.96-2.42 2.16-2.42 1.21 0 2.18 1.1 2.16 2.42 0 1.34-.96 2.42-2.16 2.42Zm7.97 0c-1.18 0-2.16-1.08-2.16-2.42 0-1.33.96-2.42 2.16-2.42 1.21 0 2.18 1.1 2.16 2.42 0 1.34-.95 2.42-2.16 2.42Z"/></svg>';
      quickNav.appendChild(quickLink);
    }

    const qrTabs = document.getElementById("qr-target-tabs");
    if (qrTabs && !qrTabs.querySelector('[data-qr-target="discord"]')) {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "qr-target-btn ltr-inline";
      btn.setAttribute("data-qr-target", "discord");
      btn.setAttribute("role", "tab");
      btn.setAttribute("aria-selected", "false");
      btn.textContent = "Discord";
      qrTabs.appendChild(btn);
    }

    if (global.BOD_SITE_CONFIG && global.BOD_SITE_CONFIG.routes) {
      global.BOD_SITE_CONFIG.routes.discord.status = "active";
      updateShowcaseCount(global.BOD_SITE_CONFIG.routes);
    }
  }

  function applyYoutubeCardVideo(video, routes) {
    if (!video || !video.videoId || !video.title) return;
    selectedYoutubeVideo = video;

    const ytCard = document.getElementById("yt-route-card");
    const ytVisualLink = document.getElementById("yt-visual-link");
    const ytPrimaryCta = document.getElementById("yt-primary-cta");
    const ytChannelLink = document.getElementById("yt-channel-link");
    const ytImg = document.getElementById("yt-feature-img");
    const ytStatus = document.getElementById("yt-status-tag");
    const ytViewsPill = document.getElementById("yt-views-pill");
    const ytDatePill = document.getElementById("yt-date-pill");
    const ytPerfPill = document.getElementById("yt-perf-pill");
    const ytDurationBadge = document.getElementById("yt-duration-badge");
    const ytShortChip = document.getElementById("yt-short-chip");
    const ytPlayOverlay = document.getElementById("yt-play-overlay");
    const ytTitle = document.getElementById("yt-route-title");
    const ytDesc = ytCard ? ytCard.querySelector("[data-route-subtitle]") : null;
    const ytCtaLabel = ytCard ? ytCard.querySelector("[data-route-cta]") : null;

    if (ytCard) ytCard.classList.add("has-latest-video");
    if (ytVisualLink && video.url) ytVisualLink.setAttribute("href", video.url);
    if (ytPrimaryCta && video.url) ytPrimaryCta.setAttribute("href", video.url);
    if (ytChannelLink) ytChannelLink.hidden = false;
    if (ytPlayOverlay) ytPlayOverlay.hidden = false;

    const thumbUrl = video.thumbnail || ("https://i.ytimg.com/vi/" + encodeURIComponent(video.videoId) + "/maxresdefault.jpg");
    if (ytImg) {
      ytImg.onerror = function () {
        ytImg.onerror = null;
        ytImg.setAttribute(
          "src",
          "https://i.ytimg.com/vi/" + encodeURIComponent(video.videoId) + "/mqdefault.jpg"
        );
      };
      ytImg.setAttribute("src", thumbUrl);
      ytImg.setAttribute("alt", video.title);
    }
    if (ytStatus) {
      const latestRoot = global.BOD_LATEST_VIDEO;
      const isNewest = latestRoot && latestRoot.videoId === video.videoId;
      ytStatus.textContent = isNewest ? "أحدث فيديو الآن" : "مقطع من القناة";
      ytStatus.classList.add("is-latest");
    }
    if (ytViewsPill) {
      if (typeof video.views === "number" && video.views > 0) {
        ytViewsPill.textContent = formatCompactNumber(video.views) + " مشاهدة";
        ytViewsPill.hidden = false;
      } else {
        ytViewsPill.hidden = true;
      }
    }
    const relDate = formatRelativeArabicDate(video.publishedAt);
    if (ytDatePill) {
      if (relDate) {
        ytDatePill.textContent = relDate;
        ytDatePill.hidden = false;
      } else {
        ytDatePill.hidden = true;
      }
    }
    if (ytShortChip) {
      ytShortChip.hidden = !video.isShort;
    }
    if (ytDurationBadge) {
      let durLabel = video.durationLabel || "";
      if (!durLabel && typeof video.durationSec === "number" && video.durationSec > 0) {
        const hrs = Math.floor(video.durationSec / 3600);
        const mins = Math.floor((video.durationSec % 3600) / 60);
        const secs = Math.floor(video.durationSec % 60);
        durLabel = hrs > 0
          ? hrs + ":" + String(mins).padStart(2, "0") + ":" + String(secs).padStart(2, "0")
          : String(mins).padStart(2, "0") + ":" + String(secs).padStart(2, "0");
      }
      if (durLabel) {
        ytDurationBadge.textContent = durLabel;
        ytDurationBadge.hidden = false;
      } else {
        ytDurationBadge.hidden = true;
      }
    }
    if (ytPerfPill) {
      const statsVideos = (global.BOD_CHANNEL_STATS && global.BOD_CHANNEL_STATS.youtube && global.BOD_CHANNEL_STATS.youtube.videos) || [];
      const viewValues = statsVideos.map((v) => v.views).filter((n) => typeof n === "number" && n > 0);
      if (viewValues.length >= 2 && typeof video.views === "number" && video.views > 0) {
        const avg = viewValues.reduce((s, n) => s + n, 0) / viewValues.length;
        const maxV = Math.max(...viewValues);
        if (video.views >= maxV) {
          ytPerfPill.textContent = "الأعلى مشاهدة";
          ytPerfPill.hidden = false;
        } else if (video.views > avg) {
          ytPerfPill.textContent = "أعلى من المتوسط";
          ytPerfPill.hidden = false;
        } else {
          ytPerfPill.hidden = true;
        }
      } else {
        ytPerfPill.hidden = true;
      }
    }
    if (ytTitle) {
      ytTitle.textContent = video.title;
      ytTitle.classList.remove("ltr-inline");
      ytTitle.classList.add("route-title--video");
    }
    if (ytDesc) {
      ytDesc.textContent = (routes && routes.youtube && routes.youtube.title)
        ? "قناة " + routes.youtube.title
        : "أحدث مقطع على القناة";
    }
    if (ytCtaLabel) ytCtaLabel.textContent = "مشاهدة المقطع";

    const cardStrip = document.getElementById("yt-recent-strip");
    if (cardStrip) {
      cardStrip.querySelectorAll("[data-card-video-id]").forEach((btn) => {
        btn.classList.toggle("is-active", btn.getAttribute("data-card-video-id") === video.videoId);
      });
    }
  }

  function hydrateFromConfig(config) {
    const profile = config.profile;
    const routes = config.routes;

    const setText = (id, val) => {
      const el = document.getElementById(id);
      if (el && val !== undefined) el.textContent = val;
    };

    setText("profile-name-sub", profile.name);
    setText("profile-tagline", profile.tagline);
    setText("profile-role", profile.role);
    setText("profile-bio", profile.bio);
    setText("station-code", profile.stationCode);
    setText("showcase-handle-text", profile.handle || "@BodRealYT");

    applyStreamStatus(profile, routes.kick);

    Object.keys(routes).forEach((key) => {
      const route = routes[key];
      const card = document.querySelector('[data-route-id="' + route.id + '"]');
      if (!card) return;

      const titleEl = card.querySelector("[data-route-title]");
      const subEl = card.querySelector("[data-route-subtitle]");
      const handleEl = card.querySelector("[data-route-handle]");
      const ctaEl = card.querySelector("[data-route-cta]");

      if (titleEl) titleEl.textContent = route.title;
      if (subEl && route.id !== "discord") subEl.textContent = route.subtitle;
      if (handleEl) handleEl.textContent = route.handle;
      if (ctaEl && route.id !== "kick") ctaEl.textContent = route.cta;

      if (route.status === "active" && route.url && card.tagName === "A") {
        card.setAttribute("href", route.url);
      }

      const quickLink = document.querySelector('[data-quick-id="' + route.id + '"]');
      if (quickLink && route.url && route.id !== "kick") {
        quickLink.setAttribute("href", route.url);
      }
    });

    const ytVisualLink = document.getElementById("yt-visual-link");
    const ytPrimaryCta = document.getElementById("yt-primary-cta");
    const ytChannelLink = document.getElementById("yt-channel-link");
    if (routes.youtube && routes.youtube.url) {
      if (ytVisualLink) ytVisualLink.setAttribute("href", routes.youtube.url);
      if (ytPrimaryCta) ytPrimaryCta.setAttribute("href", routes.youtube.url);
      if (ytChannelLink) ytChannelLink.setAttribute("href", routes.youtube.url);
    }

    const latest = global.BOD_LATEST_VIDEO;
    if (latest && latest.videoId && latest.title) {
      applyYoutubeCardVideo(latest, routes);

      const cardStrip = document.getElementById("yt-recent-strip");
      if (cardStrip && Array.isArray(latest.recent) && latest.recent.length > 1) {
        cardStrip.hidden = false;
        cardStrip.innerHTML = "";
        latest.recent.slice(0, 3).forEach((item) => {
          const btn = document.createElement("button");
          btn.type = "button";
          btn.className = "card-recent-item" + (item.videoId === latest.videoId ? " is-active" : "");
          btn.setAttribute("data-card-video-id", item.videoId);

          const thumb = document.createElement("img");
          thumb.src = item.thumbnail || ("https://i.ytimg.com/vi/" + encodeURIComponent(item.videoId) + "/mqdefault.jpg");
          thumb.alt = "";
          thumb.loading = "lazy";

          const copy = document.createElement("span");
          copy.className = "card-recent-copy";
          const title = document.createElement("span");
          title.className = "card-recent-title";
          title.textContent = item.title;
          const meta = document.createElement("span");
          meta.className = "card-recent-meta";
          const parts = [];
          if (typeof item.views === "number" && item.views > 0) {
            parts.push(formatCompactNumber(item.views) + " مشاهدة");
          }
          const rel = formatRelativeArabicDate(item.publishedAt);
          if (rel) parts.push(rel);
          meta.textContent = parts.join(" · ");

          copy.appendChild(title);
          copy.appendChild(meta);
          btn.appendChild(thumb);
          btn.appendChild(copy);
          btn.addEventListener("click", () => {
            applyYoutubeCardVideo(item, routes);
          });
          cardStrip.appendChild(btn);
        });
      }
    }

    if (routes.discord && routes.discord.status === "active" && routes.discord.url) {
      activateDiscordRoute(routes.discord);
    } else if (routes.discord) {
      setText("discord-notice-title", routes.discord.noticeTitle);
      setText("discord-notice-detail", routes.discord.noticeDetail);
    }

    updateShowcaseCount(routes);
    updateStationBoard(null, null);
  }

  function bindSpecularCards() {
    // Kept as a no-op hook: flat Ink cards avoid 3D tilt/spotlight slop
  }

  function createModalController(shellEl) {
    let activeModal = null;
    let returnFocusEl = null;

    function getFocusable(container) {
      if (!container) return [];
      return Array.from(
        container.querySelectorAll(
          'button:not([disabled]):not([hidden]), a[href], input:not([disabled]):not([hidden]), [tabindex]:not([tabindex="-1"])'
        )
      ).filter((el) => el.offsetParent !== null);
    }

    function trapTabKey(e) {
      if (!activeModal || e.key !== "Tab") return;
      const focusables = getFocusable(activeModal);
      if (focusables.length === 0) return;
      const first = focusables[0];
      const last = focusables[focusables.length - 1];
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    }

    document.addEventListener("keydown", trapTabKey);

    function open(modalEl, focusTarget, triggerEl) {
      if (!modalEl) return;
      if (activeModal && activeModal !== modalEl) close(activeModal, false);
      activeModal = modalEl;
      returnFocusEl = triggerEl || document.activeElement;
      if (shellEl) {
        if ("inert" in shellEl) shellEl.inert = true;
        shellEl.setAttribute("aria-hidden", "true");
      }
      document.body.style.overflow = "hidden";

      modalEl.hidden = false;
      window.requestAnimationFrame(() => modalEl.classList.add("is-open"));
      if (focusTarget) {
        window.setTimeout(() => {
          try { focusTarget.focus(); } catch (_) {}
        }, 20);
      }
    }

    function close(modalEl, restoreFocus) {
      const target = modalEl || activeModal;
      if (!target || target.hidden) return;
      target.classList.remove("is-open");
      if (shellEl) {
        if ("inert" in shellEl) shellEl.inert = false;
        shellEl.removeAttribute("aria-hidden");
      }
      document.body.style.overflow = "";
      const focusBack = restoreFocus !== false ? returnFocusEl : null;
      activeModal = null;

      window.setTimeout(() => {
        target.hidden = true;
        if (focusBack && typeof focusBack.focus === "function") {
          try { focusBack.focus(); } catch (_) {}
        }
      }, 180);
    }

    return {
      open: open,
      close: close,
      getActive: function () { return activeModal; },
    };
  }

  function init() {
    const config = global.BOD_SITE_CONFIG;
    if (!config) return;

    if (initOBSWidgetMode(config)) return;

    hydrateFromConfig(config);
    bindSpecularCards();

    const shellEl = document.getElementById("station-shell");
    const toastEl = document.getElementById("toast-banner");
    const clockEl = document.getElementById("station-clock");
    const periodEl = document.getElementById("station-period");
    const brandPillBtn = document.getElementById("hud-brand-trigger");
    const soundBtn = document.getElementById("toggle-sound");
    const soundVolWrap = document.getElementById("sound-volume-wrap");
    const soundVolSlider = document.getElementById("sound-volume");
    const qrBtn = document.getElementById("open-qr");
    const shareBtn = document.getElementById("share-page");
    const copyHandleBtn = document.getElementById("copy-handle-btn");
    const weatherBtns = document.querySelectorAll("[data-weather]");
    const modalCtrl = createModalController(shellEl);

    const audio = global.BodAudio.createAudioEngine();
    const savedVol = Number(safeGetStorage(STORAGE_VOLUME_KEY));
    if (savedVol >= 10 && savedVol <= 100) {
      audio.setVolume(savedVol / 100);
      if (soundVolSlider) soundVolSlider.value = String(savedVol);
    }

    // Easter Egg Archive & Achievement System (unlocks after 5 Easter Eggs)
    const eggCatalog = (global.BodEasterEggs && global.BodEasterEggs.list) || [];
    const validEggIds = new Set(eggCatalog.map((e) => e.id));
    let discoveredEggs = [];
    try {
      const parsed = JSON.parse(safeGetStorage(STORAGE_EGGS_KEY) || "[]");
      if (Array.isArray(parsed)) {
        discoveredEggs = Array.from(new Set(parsed.filter((id) => validEggIds.has(id))));
      }
    } catch (_) {}

    // Visitor Visit Streak Counter
    let visitCount = Number(safeGetStorage("bodreal_visits_v1")) || 0;
    try {
      if (!sessionStorage.getItem("bodreal_visited_session")) {
        visitCount += 1;
        safeSetStorage("bodreal_visits_v1", String(visitCount));
        sessionStorage.setItem("bodreal_visited_session", "1");
      } else if (visitCount < 1) {
        visitCount = 1;
      }
    } catch (_) {
      visitCount = Math.max(1, visitCount);
    }

    const sessionFlags = {
      qrOpened: false,
      soundUsed: false,
      handleCopied: false,
      ticketDownloaded: safeGetStorage("bodreal_ticket_downloaded_v1") === "1",
      challengeCompleted: safeGetStorage("bodreal_challenge_done_v1") === "1",
    };
    let busGame = null;
    let activeChallenge = null;
    let syncGameSkinsUi = function () {};
    let renderHighlightsShelf = function () {};
    let updateDepartureBoard = function () {};
    const secretModal = document.getElementById("secret-modal-backdrop");
    const secretClose = document.getElementById("secret-close-btn");
    const secretGrid = document.getElementById("secret-grid");
    const secretProgressLabel = document.getElementById("secret-progress-label");
    const secretLinesStat = document.getElementById("secret-lines-stat");
    const secretClicksStat = document.getElementById("secret-clicks-stat");
    const secretAllBanner = document.getElementById("secret-all-banner");
    const secretTicketBtn = document.getElementById("secret-ticket-trigger");
    const speechNextBtn = document.getElementById("speech-next-btn");
    const hudClockBtn = document.getElementById("hud-clock-btn");
    const hudTrophyBtn = document.getElementById("hud-trophy-btn");
    const hudTrophyCount = document.getElementById("hud-trophy-count");
    const stationCodeEl = document.getElementById("station-code");

    const tabBtnSecrets = document.getElementById("tab-btn-secrets");
    const tabBtnAchievements = document.getElementById("tab-btn-achievements");
    const secretTabPanel = document.getElementById("secret-tab-panel");
    const achTabPanel = document.getElementById("achievements-tab-panel");
    const achLockedCard = document.getElementById("ach-locked-card");
    const achLockedDesc = document.getElementById("ach-locked-desc");
    const achLockFill = document.getElementById("ach-lock-fill");
    const achUnlockedView = document.getElementById("ach-unlocked-view");
    const achRankLabel = document.getElementById("ach-rank-label");
    const achScoreLabel = document.getElementById("ach-score-label");
    const achGrid = document.getElementById("ach-grid");

    const achToastEl = document.getElementById("achievement-toast");
    const achToastIcon = document.getElementById("ach-toast-icon");
    const achToastKicker = document.getElementById("ach-toast-kicker");
    const achToastTitle = document.getElementById("ach-toast-title");
    const achToastDesc = document.getElementById("ach-toast-desc");

    let mascot = null;
    let atmosphere = null;
    let activePassTab = "secrets";
    let activeSecretFilter = "all";
    const secretFilterBar = document.getElementById("secret-filter-bar");

    const achQueue = [];
    let achToastBusy = false;
    const drainAchievementQueue = () => {
      if (achToastBusy || achQueue.length === 0 || !achToastEl) return;
      achToastBusy = true;
      const ach = achQueue.shift();
      if (achToastKicker) achToastKicker.textContent = "إنجاز جديد • +" + ach.pts + " نقطة";
      if (achToastTitle) achToastTitle.textContent = ach.title;
      if (achToastDesc) achToastDesc.textContent = ach.desc;
      achToastEl.classList.add("is-visible");
      audio.playSecretFanfare();
      window.setTimeout(() => {
        achToastEl.classList.remove("is-visible");
        window.setTimeout(() => {
          achToastBusy = false;
          drainAchievementQueue();
        }, 280);
      }, 3100);
    };

    const achievements = global.BodAchievements
      ? global.BodAchievements.createAchievementSystem({
          onSystemActivated: () => {
            triggerEggBurst();
            if (mascot) {
              mascot.celebrate("vip", "مبروك، فتحت نظام الإنجازات بعد 5 أسرار");
            }
          },
          onUnlock: (ach) => {
            achQueue.push(ach);
            drainAchievementQueue();
          },
        })
      : null;

    const setPassTab = (tabName) => {
      activePassTab = tabName === "achievements" ? "achievements" : "secrets";
      if (tabBtnSecrets) {
        const isSec = activePassTab === "secrets";
        tabBtnSecrets.classList.toggle("is-active", isSec);
        tabBtnSecrets.setAttribute("aria-selected", String(isSec));
      }
      if (tabBtnAchievements) {
        const isAch = activePassTab === "achievements";
        tabBtnAchievements.classList.toggle("is-active", isAch);
        tabBtnAchievements.setAttribute("aria-selected", String(isAch));
      }
      if (secretTabPanel) secretTabPanel.hidden = activePassTab !== "secrets";
      if (achTabPanel) achTabPanel.hidden = activePassTab !== "achievements";
    };

    const renderAchievementsPanel = () => {
      if (!achievements) return;
      const isOpen = achievements.isSystemUnlocked(discoveredEggs.length);
      const unlockedIds = achievements.getUnlockedIds();

      if (hudTrophyBtn) hudTrophyBtn.hidden = !isOpen;
      if (hudTrophyCount) hudTrophyCount.textContent = unlockedIds.length + "/" + achievements.list.length;
      if (tabBtnAchievements) {
        tabBtnAchievements.textContent = isOpen
          ? "الإنجازات (" + unlockedIds.length + "/" + achievements.list.length + ")"
          : "الإنجازات (" + Math.min(discoveredEggs.length, achievements.threshold) + "/" + achievements.threshold + ")";
      }
      if (tabBtnSecrets) {
        tabBtnSecrets.textContent = "الأسرار (" + discoveredEggs.length + "/" + eggCatalog.length + ")";
      }

      if (!isOpen) {
        if (achLockedCard) achLockedCard.hidden = false;
        if (achUnlockedView) achUnlockedView.hidden = true;
        if (achLockedDesc) {
          achLockedDesc.innerHTML =
            "اكتشف أول <strong>" + achievements.threshold + " أسرار</strong> في المحطة لفتح الإنجازات والرتب (" +
            discoveredEggs.length + " / " + achievements.threshold + ")";
        }
        if (achLockFill) {
          const pct = Math.min(100, (discoveredEggs.length / achievements.threshold) * 100);
          achLockFill.style.width = pct + "%";
        }
        return;
      }

      if (achLockedCard) achLockedCard.hidden = true;
      if (achUnlockedView) achUnlockedView.hidden = false;
      if (achRankLabel) achRankLabel.textContent = "الرتبة: " + achievements.getRankTitle();
      if (achScoreLabel) {
        achScoreLabel.textContent = achievements.getScore() + " / " + achievements.getMaxScore() + " نقطة";
      }
      if (!achGrid) return;
      achGrid.innerHTML = "";
      achievements.list.forEach((ach) => {
        const hasIt = unlockedIds.includes(ach.id);
        const card = document.createElement("div");
        card.className = "ach-card" + (hasIt ? " is-unlocked" : "");

        const icon = document.createElement("span");
        icon.className = "ach-card-icon";
        icon.setAttribute("aria-hidden", "true");
        icon.innerHTML = hasIt
          ? '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12" /></svg>'
          : '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="11" width="18" height="11" rx="2" /><path d="M7 11V7a5 5 0 0 1 10 0v4" /></svg>';

        const body = document.createElement("div");
        body.className = "ach-card-body";

        const head = document.createElement("div");
        head.className = "ach-card-head";

        const title = document.createElement("span");
        title.className = "ach-card-title";
        title.textContent = hasIt ? ach.title : "إنجاز مقفل";

        const pts = document.createElement("span");
        pts.className = "ach-card-pts ltr-inline";
        pts.textContent = "+" + ach.pts;

        const desc = document.createElement("span");
        desc.className = "ach-card-desc";
        desc.textContent = hasIt ? ach.desc : "متطلب مخفي — واصل استكشاف المحطة";

        head.appendChild(title);
        head.appendChild(pts);
        body.appendChild(head);
        body.appendChild(desc);
        card.appendChild(icon);
        card.appendChild(body);
        achGrid.appendChild(card);
      });
    };

    const renderSecretPass = () => {
      if (secretProgressLabel) {
        secretProgressLabel.textContent =
          "المكتشف: " + discoveredEggs.length + " من " + eggCatalog.length;
      }
      const curbCounter = document.getElementById("curb-egg-counter");
      if (curbCounter) {
        curbCounter.textContent = discoveredEggs.length + " / " + eggCatalog.length;
      }
      if (secretLinesStat && mascot) {
        secretLinesStat.textContent = "الردود: " + mascot.getHeardCount();
      }
      if (secretClicksStat && mascot) {
        secretClicksStat.textContent = "النقرات: " + mascot.getTotalClicks();
      }
      if (secretAllBanner) {
        secretAllBanner.hidden = eggCatalog.length === 0 || discoveredEggs.length < eggCatalog.length;
        if (!secretAllBanner.hidden) {
          secretAllBanner.textContent =
            "اكتشفت كل أسرار المحطة بالكامل (" + eggCatalog.length + "/" + eggCatalog.length + ")";
        }
      }
      if (secretGrid) {
        secretGrid.innerHTML = "";
        const filtered = eggCatalog.filter((egg) => {
          const isUnlocked = discoveredEggs.includes(egg.id);
          if (activeSecretFilter === "unlocked") return isUnlocked;
          if (activeSecretFilter === "locked") return !isUnlocked;
          if (activeSecretFilter === "world") return egg.category === "world";
          if (activeSecretFilter === "character") return egg.category !== "world";
          return true;
        });

        if (filtered.length === 0) {
          const emptyNote = document.createElement("p");
          emptyNote.className = "analytics-empty";
          emptyNote.textContent = activeSecretFilter === "unlocked"
            ? "لم تكتشف أي سر بعد — استكشف المحطة"
            : "لا توجد عناصر في هذا التصنيف حاليًا";
          secretGrid.appendChild(emptyNote);
        } else {
          filtered.forEach((egg) => {
            const unlocked = discoveredEggs.includes(egg.id);
            const card = document.createElement("div");
            card.className = "secret-item" + (unlocked ? " is-unlocked" : "");

            const head = document.createElement("div");
            head.className = "secret-item-head";

            const title = document.createElement("span");
            title.className = "secret-item-title";
            title.textContent = unlocked ? egg.title : "سرّ مقفل";

            const cat = document.createElement("span");
            cat.className = "secret-item-cat";
            cat.textContent = egg.category === "world" ? "عالم المحطة" : "شخصية وتفاعل";

            head.appendChild(title);
            head.appendChild(cat);

            const desc = document.createElement("span");
            desc.className = "secret-item-desc";
            desc.textContent = unlocked ? "تم اكتشافه" : "لم يُكتشف بعد — استكشف المحطة";

            card.appendChild(head);
            card.appendChild(desc);
            if (!unlocked && egg.hint) {
              const hint = document.createElement("span");
              hint.className = "secret-item-hint";
              hint.textContent = "تلميح: " + egg.hint;
              card.appendChild(hint);
            }
            secretGrid.appendChild(card);
          });
        }
      }
      renderAchievementsPanel();
    };

    const completeChallengeKind = (kind) => {
      if (activeChallenge && activeChallenge.kind === kind && !sessionFlags.challengeCompleted) {
        sessionFlags.challengeCompleted = true;
        safeSetStorage("bodreal_challenge_done_v1", "1");
        if (mascot) mascot.celebrate("party", "كفو، أنجزت تحدي بود بنجاح");
        activeChallenge = null;
      }
    };

    const evaluateAchievements = () => {
      if (!achievements) return;
      achievements.evaluate({
        eggs: discoveredEggs,
        totalEggs: eggCatalog.length,
        heardCount: mascot ? mascot.getHeardCount() : 0,
        totalTaps: mascot ? mascot.getTotalClicks() : 0,
        qrOpened: sessionFlags.qrOpened,
        soundUsed: sessionFlags.soundUsed,
        handleCopied: sessionFlags.handleCopied,
        ticketDownloaded: sessionFlags.ticketDownloaded,
        challengeCompleted: sessionFlags.challengeCompleted,
        gameBestScore: busGame ? busGame.getBest() : 0,
      });
      renderAchievementsPanel();
      syncGameSkinsUi();
    };

    const unlockEasterEgg = (eggId) => {
      if (!eggId || discoveredEggs.includes(eggId)) {
        evaluateAchievements();
        renderSecretPass();
        return false;
      }
      discoveredEggs.push(eggId);
      safeSetStorage(STORAGE_EGGS_KEY, JSON.stringify(discoveredEggs));
      if (eggId === "blackout") completeChallengeKind("blackout");
      if (discoveredEggs.length >= 5) completeChallengeKind("eggs5");
      evaluateAchievements();
      renderSecretPass();
      const info = eggCatalog.find((e) => e.id === eggId);
      if (info) {
        showToast(
          toastEl,
          "تم اكتشاف سر: " + info.title + " (" + discoveredEggs.length + "/" + eggCatalog.length + ")"
        );
      }
      return true;
    };

    const playEggSfx = (sfxName) => {
      if (!sfxName) return;
      if (sfxName === "fanfare") audio.playSecretFanfare();
      else if (sfxName === "matrix") audio.playMatrixGlitch();
      else if (sfxName === "party") audio.playPartyChiptune();
      else if (sfxName === "power") audio.playPowerUp();
      else if (sfxName === "thunder") audio.playThunder();
      else if (sfxName === "glitch") audio.playMatrixGlitch();
      else audio.playSparkPop();
    };

    const BODY_WORLD_CLASSES = [
      "is-overdrive", "is-matrix-mode", "is-party-mode", "is-ufo-mode",
      "is-snow-mode", "is-sakura-mode", "is-retro-mode", "is-sunset-mode",
      "is-neon-mode", "is-blackout-mode", "is-quake-mode", "is-invert-mode",
      "is-coffee-mode",
    ];

    let stationModeTimer = null;
    const resetSpecialStationMode = () => {
      BODY_WORLD_CLASSES.forEach((cls) => document.body.classList.remove(cls));
      if (mascot) mascot.setPartyMode(false);
      if (atmosphere) atmosphere.setSpecialEffect(null);
      if (stationCodeEl) stationCodeEl.textContent = config.profile.stationCode || "محطة بود";
    };

    const triggerEggBurst = () => {
      const bodEl = document.getElementById("bod-trigger");
      if (bodEl && atmosphere) {
        const rect = bodEl.getBoundingClientRect();
        atmosphere.triggerPixelBurst(rect.left + rect.width / 2, rect.top + rect.height * 0.3, 44);
      } else if (atmosphere) {
        atmosphere.triggerPixelBurst();
      }
    };

    mascot = global.BodMascot.createMascot({
      spriteFrames: document.querySelectorAll(".mascot-sprite"),
      reflectionFrames: document.querySelectorAll(".mascot-reflection-frame"),
      spriteStackEl: document.getElementById("bod-sprite-stack"),
      gazePupilsEl: document.getElementById("bod-gaze-pupils"),
      stageSlotEl: document.querySelector(".mascot-stage-slot"),
      triggerEl: document.getElementById("bod-trigger"),
      speechBoxEl: document.getElementById("mascot-speech"),
      speechTextEl: document.getElementById("mascot-speech-text"),
      speechStateEl: document.getElementById("speech-state"),
      onSpeak: function () {
        audio.playMascotChime();
        evaluateAchievements();
      },
      getWeatherMode: function () {
        return atmosphere ? atmosphere.getMode() : "rain";
      },
      onComboMilestone: function (kind) {
        triggerEggBurst();
        if (kind === "charge") {
          audio.playPowerUp();
          unlockEasterEgg("charge");
        } else {
          audio.playSparkPop();
          if (kind === "vip") unlockEasterEgg("vip");
          else if (kind === "flip") unlockEasterEgg("flip");
          else if (kind === "dizzy") unlockEasterEgg("dizzy");
        }
      },
      config: config.mascot,
    });

    startStationClock(clockEl, periodEl, mascot);

    // Live Kick broadcast detection & status sync (https://kick.com/bodrealyt)
    let kickMonitorRef = null;
    let analyticsCtrl = null;
    const kickQuickLink = document.getElementById("kick-quick-link");
    if (kickQuickLink) {
      const notifyKickOffline = (e) => {
        if (kickQuickLink.getAttribute("aria-disabled") !== "true") return;
        e.preventDefault();
        audio.playClickConfirm();
        showToast(toastEl, "البث على Kick أوفلاين حاليًا");
        mascot.speak("البث الحين أوفلاين — أول ما يشتغل يتفعّل زر الدخول", 2600);
      };
      kickQuickLink.addEventListener("click", notifyKickOffline);
      kickQuickLink.addEventListener("keydown", (e) => {
        if ((e.key === "Enter" || e.key === " ") && kickQuickLink.getAttribute("aria-disabled") === "true") {
          notifyKickOffline(e);
        }
      });
    }

    const backendApiBase = config.ai && config.ai.apiBase
      ? String(config.ai.apiBase).replace(/\/+$/, "")
      : "";
    let globalVisitsCount = null;
    const departureGlobalPill = document.getElementById("departure-global-pill");

    if (global.BodKick) {
      let announcedLiveToast = false;
      kickMonitorRef = global.BodKick.createKickMonitor({
        slug: "bodrealyt",
        proxyUrl: backendApiBase ? (backendApiBase + "/kick") : "",
        channelUrl: (config.routes.kick && config.routes.kick.url) || "https://kick.com/bodrealyt",
        pollIntervalMs: 60000,
        onUpdate: function (state, justWentLive) {
          applyKickLiveStatus(state, config.profile, config.routes.kick);
          updateDepartureBoard(state);
          if (analyticsCtrl) {
            analyticsCtrl.renderAll();
            updateStationBoard(state, analyticsCtrl.getKickData());
            renderHighlightsShelf();
          }
          if (mascot && typeof mascot.setKickLiveState === "function") {
            mascot.setKickLiveState(state, justWentLive);
          }
          if (justWentLive && !announcedLiveToast) {
            announcedLiveToast = true;
            showToast(toastEl, "بدأ البث المباشر الآن على Kick");
          }
        },
      });
      kickMonitorRef.start();
    }

    atmosphere = global.BodAtmosphere.createAtmosphere({
      canvas: document.getElementById("weather-canvas"),
      scenePhoto: document.getElementById("scene-photo"),
      sceneBackdrop: document.getElementById("scene-backdrop"),
      flashEl: document.getElementById("lightning-flash"),
      onLightning: function (fromUser) {
        audio.playThunder();
        mascot.reactToLightning(fromUser);
      },
    });

    // Mascot subtle pointer gaze + Blackout flashlight coordinate tracking
    if (!window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      const bodTriggerEl = document.getElementById("bod-trigger");
      let cachedBodCx = window.innerWidth * 0.5;
      let cachedBodCy = window.innerHeight * 0.5;
      const updateBodCenter = () => {
        if (!bodTriggerEl) return;
        const rect = bodTriggerEl.getBoundingClientRect();
        if (rect.width > 0) {
          cachedBodCx = rect.left + rect.width / 2;
          cachedBodCy = rect.top + rect.height / 2;
        }
      };
      updateBodCenter();
      window.addEventListener("resize", updateBodCenter, { passive: true });
      window.addEventListener("scroll", updateBodCenter, { passive: true });

      window.addEventListener(window.PointerEvent ? "pointermove" : "mousemove", (e) => {
        if (e.pointerType === "touch") return;
        document.documentElement.style.setProperty("--spot-x", e.clientX.toFixed(0) + "px");
        document.documentElement.style.setProperty("--spot-y", e.clientY.toFixed(0) + "px");
        if (!bodTriggerEl) return;
        const nx = (e.clientX - cachedBodCx) / (window.innerWidth * 0.6);
        const ny = (e.clientY - cachedBodCy) / (window.innerHeight * 0.6);
        mascot.setPointerLook(nx, ny);
      }, { passive: true });
    }

    let busBusy = false;
    const midnightBusEl = document.getElementById("midnight-bus");
    const triggerMidnightBus = () => {
      if (busBusy) return;
      busBusy = true;
      audio.playBusPass();
      if (midnightBusEl) {
        midnightBusEl.classList.remove("is-passing");
        void midnightBusEl.offsetWidth;
        midnightBusEl.classList.add("is-passing");
      }
      mascot.celebrate("bus", "باص منتصف الليل BOD 404 مرّ من المحطة");
      const isNew = unlockEasterEgg("bus");
      if (!isNew) showToast(toastEl, "وصل باص منتصف الليل BOD 404");
      window.setTimeout(() => {
        busBusy = false;
        if (midnightBusEl) midnightBusEl.classList.remove("is-passing");
      }, 2750);
    };

    const runEggObject = (egg) => {
      if (!egg) return;
      if (egg.action === "bus") {
        triggerMidnightBus();
        return;
      }

      if (egg.mode) {
        const m = egg.mode;
        const dur = m.duration || 9500;
        window.clearTimeout(stationModeTimer);
        resetSpecialStationMode();
        if (m.cls) document.body.classList.add(m.cls);
        if (stationCodeEl && m.hud) stationCodeEl.textContent = m.hud;
        if (m.canvas) atmosphere.setSpecialEffect(m.canvas, dur);
        if (m.partyDance) mascot.setPartyMode(true);
        if (m.lightning) atmosphere.triggerLightning();
        if (m.burst) triggerEggBurst();
        if (m.vip) mascot.celebrate("vip");
        playEggSfx(m.sfx);
        if (m.move) mascot.playMove(m.move, m.speech, m.badge, "cyan", m.hud, m.face, m.prop);
        const isNew = unlockEasterEgg(egg.id);
        if (!isNew) showToast(toastEl, egg.title);
        stationModeTimer = window.setTimeout(resetSpecialStationMode, dur);
        return;
      }

      if (egg.move) {
        const mv = egg.move;
        if (mv.crown) mascot.setCrownGlow(true);
        if (mv.burst) triggerEggBurst();
        playEggSfx(mv.sfx);
        mascot.playMove(mv.name, mv.speech, mv.badge, "gold", egg.id.toUpperCase(), mv.face, mv.prop);
        const isNew = unlockEasterEgg(egg.id);
        if (!isNew) showToast(toastEl, egg.title);
      }
    };

    const triggerEggById = (id) => {
      const found = eggCatalog.find((e) => e.id === id);
      if (found) runEggObject(found);
    };

    const secretCommandForm = document.getElementById("secret-command-form");
    const secretCommandInput = document.getElementById("secret-command-input");

    const openSecretPass = (triggerEl, initialTab) => {
      if (!secretModal) return;
      mascot.speak("هنا سجل الأسرار الـ " + eggCatalog.length + " والإنجازات", 2400);
      evaluateAchievements();
      setPassTab(initialTab || "secrets");
      renderSecretPass();
      modalCtrl.open(secretModal, secretClose, triggerEl);
      audio.playClickConfirm();
    };

    if (secretCommandForm && secretCommandInput) {
      secretCommandForm.addEventListener("submit", (e) => {
        e.preventDefault();
        const raw = secretCommandInput.value.trim();
        if (!raw) return;
        const matched = global.BodEasterEggs && typeof global.BodEasterEggs.findEggByCommand === "function"
          ? global.BodEasterEggs.findEggByCommand(raw)
          : null;

        if (!matched) {
          audio.playHoverTick();
          showToast(toastEl, "كلمة غير معروفة — واصل الاستكشاف");
          return;
        }
        if (matched.action === "custom") {
          showToast(toastEl, "هذا السر يُكتشف بالتفاعل المباشر داخل المحطة");
          return;
        }
        secretCommandInput.value = "";
        modalCtrl.close(secretModal);
        window.setTimeout(() => runEggObject(matched), 190);
      });
    }

    if (secretFilterBar) {
      secretFilterBar.addEventListener("click", (e) => {
        const btn = e.target.closest("[data-secret-filter]");
        if (!btn) return;
        activeSecretFilter = btn.getAttribute("data-secret-filter") || "all";
        secretFilterBar.querySelectorAll("[data-secret-filter]").forEach((el) => {
          const active = el === btn;
          el.classList.toggle("is-active", active);
          el.setAttribute("aria-pressed", String(active));
        });
        audio.playHoverTick();
        renderSecretPass();
      });
    }

    if (tabBtnSecrets) tabBtnSecrets.addEventListener("click", () => setPassTab("secrets"));
    if (tabBtnAchievements) tabBtnAchievements.addEventListener("click", () => setPassTab("achievements"));
    if (hudTrophyBtn) {
      hudTrophyBtn.addEventListener("click", () => openSecretPass(hudTrophyBtn, "achievements"));
    }
    if (secretTicketBtn) {
      secretTicketBtn.addEventListener("click", () => openSecretPass(secretTicketBtn, "secrets"));
    }
    evaluateAchievements();
    if (secretClose) secretClose.addEventListener("click", () => modalCtrl.close(secretModal));
    if (secretModal) {
      secretModal.addEventListener("click", (e) => {
        if (e.target === secretModal) modalCtrl.close(secretModal);
      });
    }

    const taglineBtn = document.getElementById("profile-tagline");
    let taglineStreak = 0;
    let taglineLastAt = 0;
    if (taglineBtn) {
      taglineBtn.addEventListener("click", () => {
        const now = Date.now();
        taglineStreak = now - taglineLastAt < 900 ? taglineStreak + 1 : 1;
        taglineLastAt = now;
        if (taglineStreak >= 3) {
          taglineStreak = 0;
          triggerEggById("party");
        } else {
          audio.playHoverTick();
          mascot.spawnFloatBadge("BOD", "amber");
        }
      });
    }

    let clockClicks = 0;
    let clockLastAt = 0;
    if (hudClockBtn) {
      hudClockBtn.addEventListener("click", () => {
        const now = Date.now();
        clockClicks = now - clockLastAt < 1000 ? clockClicks + 1 : 1;
        clockLastAt = now;
        if (clockClicks >= 3) {
          clockClicks = 0;
          triggerEggById("blackout");
          return;
        }
        audio.playSparkPop();
        mascot.playMove("peek", "الساعة الحين " + (clockEl ? clockEl.textContent : "") + " بتوقيت جهازك", (clockEl ? clockEl.textContent : "الوقت"), "amber", null, "happy");
        unlockEasterEgg("secret_clock");
      });
    }

    const wordmarkBtn = document.getElementById("bod-wordmark-btn");
    if (wordmarkBtn) {
      wordmarkBtn.addEventListener("click", triggerMidnightBus);
    }

    const avatarEasterBtn = document.getElementById("avatar-easter-btn");
    if (avatarEasterBtn) {
      avatarEasterBtn.addEventListener("click", () => {
        avatarEasterBtn.classList.remove("is-flipped");
        void avatarEasterBtn.offsetWidth;
        avatarEasterBtn.classList.add("is-flipped");
        audio.playSparkPop();
        mascot.setExpression("wink", 2400);
        mascot.spawnFloatBadge("هلا", "amber");
        mascot.speak("تشيّك على الصورة الشخصية؟ JUST FOR FUN", 2200);
        unlockEasterEgg("secret_avatar");
      });
    }

    const seenWeatherModes = new Set();
    const applyWeatherMode = (nextMode, announce) => {
      if (announce) {
        window.clearTimeout(stationModeTimer);
        resetSpecialStationMode();
      }
      const actual = atmosphere.setMode(nextMode);
      seenWeatherModes.add(actual);
      document.documentElement.dataset.weather = actual;
      safeSetStorage(STORAGE_WEATHER_KEY, actual);
      audio.setWeatherMode(actual);

      weatherBtns.forEach((btn) => {
        const active = btn.getAttribute("data-weather") === actual;
        btn.setAttribute("aria-pressed", String(active));
        btn.classList.toggle("is-active", active);
      });

      if (announce) {
        audio.playClickConfirm();
        if (seenWeatherModes.size >= 3) {
          unlockEasterEgg("secret_weather");
        }
        if (actual === "storm") {
          atmosphere.triggerLightning();
          mascot.speak("وضع العاصفة والبرق في المحطة", 2400);
        } else if (actual === "calm") {
          mascot.speak("غسق هادئ حول المحطة", 2000);
        } else {
          mascot.speak("أجواء مطر الليل في المحطة", 2000);
        }
      }
    };

    const defaultWeather = window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "calm" : "rain";
    applyWeatherMode(safeGetStorage(STORAGE_WEATHER_KEY) || defaultWeather, false);

    weatherBtns.forEach((btn) => {
      btn.addEventListener("click", () => {
        const target = btn.getAttribute("data-weather");
        const hasSpecialMode = BODY_WORLD_CLASSES.some((cls) => document.body.classList.contains(cls));
        if (target === atmosphere.getMode() && !hasSpecialMode) {
          if (target === "storm") {
            atmosphere.triggerLightning();
          }
          return;
        }
        applyWeatherMode(target, true);
      });
    });

    let brandStreak = 0;
    let brandLastClick = 0;
    if (brandPillBtn) {
      brandPillBtn.addEventListener("click", () => {
        const now = Date.now();
        brandStreak = now - brandLastClick < 900 ? brandStreak + 1 : 1;
        brandLastClick = now;
        if (brandStreak >= 5) {
          brandStreak = 0;
          triggerEggById("overdrive");
          return;
        }
        atmosphere.triggerLightning();
        mascot.speak("وميض برق المحطة", 2200);
      });
    }

    const lofiBtn = document.getElementById("toggle-lofi");
    const radioChannelBtn = document.getElementById("radio-channel-btn");
    const audioVizCanvas = document.getElementById("audio-viz-canvas");
    const audioVizCtx = audioVizCanvas ? audioVizCanvas.getContext("2d") : null;
    const vizBins = typeof Uint8Array !== "undefined" ? new Uint8Array(32) : null;
    let vizRaf = null;

    const drawAudioVisualizer = () => {
      if (!audioVizCtx || !audioVizCanvas) {
        vizRaf = null;
        return;
      }
      if (!audio.isEnabled() || document.hidden) {
        audioVizCtx.clearRect(0, 0, audioVizCanvas.width, audioVizCanvas.height);
        vizRaf = null;
        return;
      }
      const w = audioVizCanvas.width;
      const h = audioVizCanvas.height;
      audioVizCtx.clearRect(0, 0, w, h);
      const hasData = vizBins && audio.getAnalyserBins(vizBins);
      const barCount = 8;
      const barW = 4;
      const gap = 2;
      for (let i = 0; i < barCount; i += 1) {
        const rawVal = hasData ? vizBins[i + 1] : 0;
        const barH = Math.max(2, Math.round((rawVal / 255) * (h - 2)));
        audioVizCtx.fillStyle = i >= 5 ? "#4cc9f0" : "#f0b142";
        audioVizCtx.fillRect(i * (barW + gap) + 1, h - barH, barW, barH);
      }
      vizRaf = window.requestAnimationFrame(drawAudioVisualizer);
    };

    const syncAudioUi = () => {
      const isOn = audio.isEnabled();
      const isMusicOn = isOn && audio.isMusicEnabled();
      if (soundBtn) {
        soundBtn.setAttribute("aria-pressed", String(isOn));
        const label = soundBtn.querySelector(".hud-btn-label");
        if (label) label.textContent = isOn ? "صوت: شغال" : "الصوت";
      }
      if (soundVolWrap) soundVolWrap.hidden = !isOn;
      if (lofiBtn) lofiBtn.setAttribute("aria-pressed", String(isMusicOn));
      if (radioChannelBtn && typeof audio.getMusicChannelLabel === "function") {
        radioChannelBtn.textContent = audio.getMusicChannelLabel();
      }
      if (isOn && audioVizCtx && vizRaf === null && !document.hidden) {
        vizRaf = window.requestAnimationFrame(drawAudioVisualizer);
      }
    };

    let updatesIntro = null;

    const toggleStationAudio = () => {
      if (!audio.isSupported()) return;
      const next = audio.setEnabled(!audio.isEnabled());
      syncAudioUi();
      if (updatesIntro && typeof updatesIntro.syncAmbientUi === "function") {
        updatesIntro.syncAmbientUi();
      }
      if (next) {
        sessionFlags.soundUsed = true;
        evaluateAchievements();
        audio.playClickConfirm();
        mascot.speak("شغّلنا صوت الأجواء في المحطة", 2200);
      } else {
        mascot.speak("كتمنا صوت الأجواء", 1800);
      }
    };

    const toggleLofiRadio = () => {
      if (!audio.isSupported()) return;
      const next = audio.setMusicEnabled(!audio.isMusicEnabled());
      if (next) {
        sessionFlags.soundUsed = true;
        evaluateAchievements();
        mascot.speak("شغّلنا راديو " + audio.getMusicChannelLabel() + " الليلي للمحطة", 2400);
      } else {
        mascot.speak("أوقفنا موسيقى الراديو وبقينا على صوت المطر", 2000);
      }
      syncAudioUi();
    };

    const cycleStationRadioChannel = () => {
      if (!audio.isSupported()) return;
      const spec = audio.cycleMusicChannel();
      if (!audio.isMusicEnabled()) audio.setMusicEnabled(true);
      sessionFlags.soundUsed = true;
      evaluateAchievements();
      syncAudioUi();
      mascot.speak("حوّلنا الراديو إلى قناة " + spec.label, 2200);
    };

    if (soundBtn) {
      if (!audio.isSupported()) {
        soundBtn.hidden = true;
      } else {
        soundBtn.addEventListener("click", toggleStationAudio);
      }
    }

    if (lofiBtn) {
      lofiBtn.addEventListener("click", toggleLofiRadio);
    }

    if (radioChannelBtn) {
      radioChannelBtn.addEventListener("click", cycleStationRadioChannel);
    }

    document.addEventListener("visibilitychange", () => {
      if (!document.hidden && audio.isEnabled() && audioVizCtx && vizRaf === null) {
        vizRaf = window.requestAnimationFrame(drawAudioVisualizer);
      }
    });

    if (soundVolSlider) {
      soundVolSlider.addEventListener("input", () => {
        const val = Number(soundVolSlider.value);
        audio.setVolume(val / 100);
        safeSetStorage(STORAGE_VOLUME_KEY, String(val));
        if (val >= 100 && audio.isEnabled()) {
          unlockEasterEgg("secret_dj");
        }
      });
    }

    // Route & Quick-Social hover/focus speech + Mascot glance
    const bindMascotRouteReaction = (el, routeId) => {
      const route = config.routes[routeId];
      if (!route || !route.bodQuip) return;
      const enter = () => {
        audio.playHoverTick();
        mascot.setLookAtShowcase(true);
        mascot.speak(route.bodQuip, 2200);
      };
      const leave = () => {
        mascot.setLookAtShowcase(false);
      };
      el.addEventListener("mouseenter", enter);
      el.addEventListener("focusin", enter);
      el.addEventListener("mouseleave", leave);
      el.addEventListener("focusout", leave);
    };

    document.querySelectorAll("[data-route-id]").forEach((card) => {
      bindMascotRouteReaction(card, card.getAttribute("data-route-id"));
    });
    document.querySelectorAll("[data-quick-id]").forEach((link) => {
      bindMascotRouteReaction(link, link.getAttribute("data-quick-id"));
    });

    // Copy @BodRealYT handle button (3x -> handle_fan secret)
    let copyCount = 0;
    if (copyHandleBtn) {
      copyHandleBtn.addEventListener("click", async () => {
        const handle = config.profile.handle || "@BodRealYT";
        try {
          await copyText(handle);
          copyCount += 1;
          sessionFlags.handleCopied = true;
          evaluateAchievements();
          audio.playClickConfirm();
          showToast(toastEl, "تم نسخ " + handle);
          if (copyCount >= 3) {
            mascot.playMove("nod", "حفظنا المعرّف بالحافظة ثلاث مرات", "x3", "amber");
            unlockEasterEgg("secret_handle");
          } else {
            mascot.speak("تم نسخ المعرّف الرسمي " + handle, 2000);
          }
        } catch (_) {
          showToast(toastEl, "تعذر النسخ التلقائي");
        }
      });
    }

    // Discord Coming Soon Disclosure
    const discordBtn = document.getElementById("discord-soon-btn");
    const discordNotice = document.getElementById("discord-soon-notice");
    if (discordBtn && discordNotice) {
      discordBtn.addEventListener("click", () => {
        const expanded = discordBtn.getAttribute("aria-expanded") === "true";
        const next = !expanded;
        discordBtn.setAttribute("aria-expanded", String(next));
        discordNotice.hidden = !next;
        audio.playClickConfirm();
        mascot.speak(config.routes.discord.bodQuip, 2600);
      });
    }

    // Share / Copy Page URL
    if (shareBtn) {
      shareBtn.addEventListener("click", async () => {
        const shareUrl = window.location.href;
        if (navigator.share && shareUrl.startsWith("http")) {
          try {
            await navigator.share({
              title: config.profile.name + " | " + config.profile.tagline,
              text: config.profile.bio,
              url: shareUrl,
            });
            mascot.speak("يعطيك العافية على مشاركة الصفحة", 2200);
            return;
          } catch (err) {
            if (err && err.name === "AbortError") return;
          }
        }
        try {
          await copyText(shareUrl);
          audio.playClickConfirm();
          shareBtn.classList.add("is-copied");
          showToast(toastEl, "تم نسخ رابط الصفحة للمشاركة");
          mascot.speak("تم نسخ الرابط للمشاركة", 2200);
          window.setTimeout(() => shareBtn.classList.remove("is-copied"), 2000);
        } catch (_) {
          showToast(toastEl, "انسخ الرابط من شريط المتصفح للمشاركة");
        }
      });
    }

    // QR Studio Modal
    const qrModal = document.getElementById("qr-modal-backdrop");
    const qrClose = document.getElementById("qr-close-btn");
    const qrCanvas = document.getElementById("qr-canvas");
    const qrStageBox = document.querySelector(".qr-stage-box");
    const qrCanvasFrame = document.getElementById("qr-canvas-frame");
    const qrObsPreviewCard = document.getElementById("qr-obs-preview-card");
    const qrObsPreviewCanvas = document.getElementById("qr-obs-preview-canvas");
    const qrObsPreviewBrand = document.getElementById("qr-obs-preview-brand");
    const qrObsPreviewStatus = document.getElementById("qr-obs-preview-status");
    const qrObsPreviewLabel = document.getElementById("qr-obs-preview-label");
    const qrPreviewToggle = document.getElementById("qr-preview-toggle");
    const qrUrlEl = document.getElementById("qr-url-preview");
    const qrCopyBtn = document.getElementById("qr-copy-btn");
    const qrDownloadBtn = document.getElementById("qr-download-btn");
    const qrTargetTabs = document.getElementById("qr-target-tabs");
    const qrTransparentToggle = document.getElementById("qr-transparent-toggle");
    const qrCopyObsQrBtn = document.getElementById("qr-copy-obs-qr");
    const qrCopyObsLiveBtn = document.getElementById("qr-copy-obs-live");
    const qrCopyObsSceneBtn = document.getElementById("qr-copy-obs-scene");
    const stationFallbackUrl = config.profile.stationUrl || "https://aonbo7.github.io/BodRealYT/";
    let activeQrTarget = "page";
    let isObsPreview = false;

    const getQRTargetInfo = (targetKey) => {
      if (targetKey === "page") {
        return {
          url: getCleanStationUrl(stationFallbackUrl),
          subtitle: config.profile.handle || "@BodRealYT",
          footer: "امسح الباركود لفتح محطة الروابط",
          label: "امسح الباركود لكل الروابط",
          brand: "Bod Real",
        };
      }
      const route = config.routes[targetKey];
      if (route && route.url) {
        return {
          url: route.url,
          subtitle: route.title + " — " + (route.handle || "@BodRealYT"),
          footer: "امسح لفتح " + route.title,
          label: "امسح لفتح " + route.title,
          brand: "Bod Real — " + route.title,
        };
      }
      return getQRTargetInfo("page");
    };

    const renderActiveQR = () => {
      if (!qrCanvas) return;
      const info = getQRTargetInfo(activeQrTarget);
      global.BodQR.renderQRToCanvas(qrCanvas, info.url, { size: 220 });
      if (qrObsPreviewCanvas) {
        global.BodQR.renderQRToCanvas(qrObsPreviewCanvas, info.url, { size: 160 });
      }
      if (qrObsPreviewBrand) qrObsPreviewBrand.textContent = info.brand;
      if (qrObsPreviewLabel) qrObsPreviewLabel.textContent = info.label;
      if (qrObsPreviewCard && qrObsPreviewStatus) {
        const kickState = kickMonitorRef ? kickMonitorRef.getState() : null;
        const isKickLive = Boolean(kickState && kickState.isLive);
        qrObsPreviewCard.classList.toggle("is-kick-live", isKickLive);
        qrObsPreviewStatus.textContent = isKickLive
          ? ("مباشر" + (kickState.viewers > 0 ? " • " + formatCompactNumber(kickState.viewers) + " مشاهد" : ""))
          : "Browser Source";
      }
      if (qrStageBox) qrStageBox.classList.toggle("is-obs-preview", isObsPreview);
      if (qrCanvasFrame) qrCanvasFrame.hidden = isObsPreview;
      if (qrObsPreviewCard) qrObsPreviewCard.hidden = !isObsPreview;
      if (qrPreviewToggle) {
        qrPreviewToggle.setAttribute("aria-pressed", String(isObsPreview));
      }
      if (qrUrlEl) qrUrlEl.textContent = info.url;
      if (qrTargetTabs) {
        qrTargetTabs.querySelectorAll("[data-qr-target]").forEach((btn) => {
          const isMatch = btn.getAttribute("data-qr-target") === activeQrTarget;
          btn.classList.toggle("is-active", isMatch);
          btn.setAttribute("aria-selected", String(isMatch));
        });
      }
    };

    if (qrPreviewToggle) {
      qrPreviewToggle.addEventListener("click", () => {
        isObsPreview = !isObsPreview;
        audio.playClickConfirm();
        renderActiveQR();
      });
    }

    if (qrCopyObsQrBtn) {
      qrCopyObsQrBtn.addEventListener("click", async () => {
        const base = getCleanStationUrl(stationFallbackUrl);
        const sep = base.includes("?") ? "&" : "?";
        const obsUrl = base + sep + "obs=qr" + (activeQrTarget !== "page" ? "&target=" + encodeURIComponent(activeQrTarget) : "");
        try {
          await copyText(obsUrl);
          audio.playClickConfirm();
          showToast(toastEl, "تم نسخ رابط OBS QR");
        } catch (_) {
          showToast(toastEl, "تعذر النسخ التلقائي");
        }
      });
    }

    if (qrCopyObsLiveBtn) {
      qrCopyObsLiveBtn.addEventListener("click", async () => {
        const base = getCleanStationUrl(stationFallbackUrl);
        const sep = base.includes("?") ? "&" : "?";
        const obsUrl = base + sep + "obs=live";
        try {
          await copyText(obsUrl);
          audio.playClickConfirm();
          showToast(toastEl, "تم نسخ رابط ودجت OBS المباشر");
        } catch (_) {
          showToast(toastEl, "تعذر النسخ التلقائي");
        }
      });
    }

    if (qrCopyObsSceneBtn) {
      qrCopyObsSceneBtn.addEventListener("click", async () => {
        const base = getCleanStationUrl(stationFallbackUrl);
        const sep = base.includes("?") ? "&" : "?";
        const obsUrl = base + sep + "obs=scene";
        try {
          await copyText(obsUrl);
          audio.playClickConfirm();
          showToast(toastEl, "تم نسخ رابط مشهد المحطة الكامل لـ OBS");
        } catch (_) {
          showToast(toastEl, "تعذر النسخ التلقائي");
        }
      });
    }

    const openQRModal = (triggerEl) => {
      if (!qrModal || !qrCanvas) return;
      sessionFlags.qrOpened = true;
      evaluateAchievements();
      renderActiveQR();
      modalCtrl.open(qrModal, qrClose, triggerEl || qrBtn);
      audio.playClickConfirm();
      mascot.speak("استوديو QR جاهز — اختر المنصة وحمّل البطاقة", 2600);
    };

    if (qrBtn) qrBtn.addEventListener("click", () => openQRModal(qrBtn));
    if (qrClose) qrClose.addEventListener("click", () => modalCtrl.close(qrModal));
    if (qrModal) {
      qrModal.addEventListener("click", (e) => {
        if (e.target === qrModal) modalCtrl.close(qrModal);
      });
    }
    if (qrTargetTabs) {
      qrTargetTabs.addEventListener("click", (e) => {
        const btn = e.target.closest("[data-qr-target]");
        if (!btn) return;
        activeQrTarget = btn.getAttribute("data-qr-target");
        audio.playClickConfirm();
        renderActiveQR();
      });
    }
    if (qrCopyBtn) {
      qrCopyBtn.addEventListener("click", async () => {
        try {
          await copyText(getQRTargetInfo(activeQrTarget).url);
          audio.playClickConfirm();
          showToast(toastEl, "تم نسخ الرابط");
        } catch (_) {
          showToast(toastEl, "تعذر النسخ التلقائي");
        }
      });
    }
    if (qrDownloadBtn && qrCanvas) {
      qrDownloadBtn.addEventListener("click", () => {
        const info = getQRTargetInfo(activeQrTarget);
        const pngData = global.BodQR.exportOBSPassPNG(qrCanvas, {
          transparent: Boolean(qrTransparentToggle && qrTransparentToggle.checked),
          subtitle: info.subtitle,
          footer: info.footer,
        });
        const link = document.createElement("a");
        link.download = "bodreal-qr-" + activeQrTarget + ".png";
        link.href = pngData;
        link.click();
        audio.playClickConfirm();
        showToast(toastEl, "تم تحميل بطاقة QR للبث");
      });
    }

    // In-Station YouTube Cinema Theater Modal
    const theaterModal = document.getElementById("theater-modal-backdrop");
    const theaterClose = document.getElementById("theater-close-btn");
    const theaterTitle = document.getElementById("theater-modal-title");
    const theaterIframe = document.getElementById("theater-iframe");
    const theaterRecentStrip = document.getElementById("theater-recent-strip");
    const theaterDateNote = document.getElementById("theater-date-note");
    const theaterOpenYt = document.getElementById("theater-open-yt");
    const latestVideo = global.BOD_LATEST_VIDEO;

    const selectTheaterVideo = (video) => {
      if (!video || !video.videoId) return;
      if (theaterTitle) theaterTitle.textContent = video.title || "أحدث مقطع على BOD YT";
      if (theaterOpenYt) theaterOpenYt.setAttribute("href", video.url || config.routes.youtube.url);
      if (theaterIframe) {
        theaterIframe.setAttribute(
          "src",
          "https://www.youtube-nocookie.com/embed/" + encodeURIComponent(video.videoId) + "?autoplay=1&rel=0"
        );
      }
      if (theaterDateNote) {
        const rel = formatRelativeArabicDate(video.publishedAt);
        theaterDateNote.textContent = rel ? "نُشر " + rel : "قناة @BodRealYT الرسمية";
      }
      if (theaterRecentStrip) {
        theaterRecentStrip.querySelectorAll("[data-video-id]").forEach((btn) => {
          btn.classList.toggle("is-active", btn.getAttribute("data-video-id") === video.videoId);
        });
      }
    };

    const closeTheaterModal = () => {
      if (theaterIframe) theaterIframe.setAttribute("src", "about:blank");
      modalCtrl.close(theaterModal);
    };

    if (latestVideo && latestVideo.videoId && window.location.protocol.startsWith("http")) {
      const ytTriggers = [
        document.getElementById("yt-visual-link"),
        document.getElementById("yt-primary-cta"),
      ].filter(Boolean);

      if (theaterRecentStrip && Array.isArray(latestVideo.recent) && latestVideo.recent.length > 1) {
        theaterRecentStrip.hidden = false;
        latestVideo.recent.slice(0, 3).forEach((item) => {
          const btn = document.createElement("button");
          btn.type = "button";
          btn.className = "theater-recent-item";
          btn.setAttribute("data-video-id", item.videoId);

          const thumb = document.createElement("img");
          thumb.src = item.thumbnail;
          thumb.alt = "";
          const label = document.createElement("span");
          label.textContent = item.title;

          btn.appendChild(thumb);
          btn.appendChild(label);
          btn.addEventListener("click", () => {
            audio.playClickConfirm();
            selectTheaterVideo(item);
          });
          theaterRecentStrip.appendChild(btn);
        });
      }

      ytTriggers.forEach((trigger) => {
        trigger.addEventListener("click", (e) => {
          if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
          e.preventDefault();
          selectTheaterVideo(selectedYoutubeVideo || latestVideo);
          modalCtrl.open(theaterModal, theaterClose, trigger);
          audio.playClickConfirm();
          mascot.speak("مشاهدة ممتعة داخل شاشة المحطة", 2400);
        });
      });
    }

    if (theaterClose) theaterClose.addEventListener("click", closeTheaterModal);
    if (theaterModal) {
      theaterModal.addEventListener("click", (e) => {
        if (e.target === theaterModal) closeTheaterModal();
      });
    }

    // Channel Analytics Modal (YouTube & Kick)
    const analyticsModal = document.getElementById("analytics-modal-backdrop");
    const analyticsClose = document.getElementById("analytics-close-btn");
    const openAnalyticsBtn = document.getElementById("open-analytics");

    if (global.BodAnalytics && analyticsModal) {
      analyticsCtrl = global.BodAnalytics.createAnalyticsController({
        kickSlug: "bodrealyt",
        kickProxyUrl: backendApiBase ? (backendApiBase + "/kick") : "",
        formatRelativeDate: formatRelativeArabicDate,
        getKickLiveState: function () {
          return kickMonitorRef ? kickMonitorRef.getState() : null;
        },
        onKickDataUpdate: function (kickData) {
          updateStationBoard(kickMonitorRef ? kickMonitorRef.getState() : null, kickData);
        },
        onWatchYoutube: function (video) {
          if (!video) return;
          if (video.videoId && window.location.protocol.startsWith("http") && theaterModal) {
            modalCtrl.close(analyticsModal, false);
            window.setTimeout(() => {
              selectTheaterVideo(video);
              modalCtrl.open(theaterModal, theaterClose, openAnalyticsBtn);
            }, 190);
          } else if (video.url) {
            window.open(video.url, "_blank", "noopener,noreferrer");
          }
        },
        tabYtBtn: document.getElementById("tab-btn-analytics-yt"),
        tabKickBtn: document.getElementById("tab-btn-analytics-kick"),
        ytPanel: document.getElementById("analytics-yt-panel"),
        kickPanel: document.getElementById("analytics-kick-panel"),
        ytKpiGrid: document.getElementById("analytics-yt-kpis"),
        ytBarsEl: document.getElementById("analytics-yt-bars"),
        ytMetaNote: document.getElementById("analytics-yt-meta"),
        kickStatusBanner: document.getElementById("analytics-kick-status"),
        kickStatusText: document.getElementById("analytics-kick-status-text"),
        kickSourcePill: document.getElementById("analytics-kick-source"),
        kickKpiGrid: document.getElementById("analytics-kick-kpis"),
        kickBarsEl: document.getElementById("analytics-kick-bars"),
        kickClipsNote: document.getElementById("analytics-kick-clips"),
        kickRefreshBtn: document.getElementById("analytics-kick-refresh"),
      });
    }

    const openAnalyticsModal = (initialTab, triggerEl) => {
      if (!analyticsModal || !analyticsCtrl) return;
      const tab = initialTab === "kick" ? "kick" : "youtube";
      analyticsCtrl.setTab(tab);
      analyticsCtrl.renderAll();
      analyticsCtrl.refreshKickLive();
      modalCtrl.open(analyticsModal, analyticsClose, triggerEl || openAnalyticsBtn);
      audio.playClickConfirm();
      mascot.speak(
        tab === "kick"
          ? "تحليلات بثوث Kick المباشرة والـ VODs"
          : "تحليلات قناة BOD YT وأداء المقاطع",
        2400
      );
    };

    if (openAnalyticsBtn) {
      openAnalyticsBtn.addEventListener("click", () => openAnalyticsModal("youtube", openAnalyticsBtn));
    }
    const ytAnalyticsBtn = document.getElementById("yt-analytics-btn");
    if (ytAnalyticsBtn) {
      ytAnalyticsBtn.addEventListener("click", () => openAnalyticsModal("youtube", ytAnalyticsBtn));
    }
    const kickAnalyticsBtn = document.getElementById("kick-analytics-btn");
    if (kickAnalyticsBtn) {
      kickAnalyticsBtn.addEventListener("click", () => openAnalyticsModal("kick", kickAnalyticsBtn));
    }
    const kickLastVodBtn = document.getElementById("kick-last-vod");
    if (kickLastVodBtn) {
      kickLastVodBtn.addEventListener("click", () => openAnalyticsModal("kick", kickLastVodBtn));
    }
    const boardAnalyticsBtn = document.getElementById("board-analytics-btn");
    if (boardAnalyticsBtn) {
      boardAnalyticsBtn.addEventListener("click", () => openAnalyticsModal("youtube", boardAnalyticsBtn));
    }
    if (analyticsClose) {
      analyticsClose.addEventListener("click", () => modalCtrl.close(analyticsModal));
    }
    if (analyticsModal) {
      analyticsModal.addEventListener("click", (e) => {
        if (e.target === analyticsModal) modalCtrl.close(analyticsModal);
      });
    }

    // Cinema / Ambient Diorama Mode (Alt+F)
    const cinemaBtn = document.getElementById("toggle-cinema");
    const cinemaExitPill = document.getElementById("cinema-exit-pill");
    const setCinemaMode = (next) => {
      const active = Boolean(next);
      document.body.classList.toggle("is-cinema-mode", active);
      if (cinemaBtn) cinemaBtn.setAttribute("aria-pressed", String(active));
      if (cinemaExitPill) cinemaExitPill.hidden = !active;
      audio.playClickConfirm();
      if (active) {
        mascot.speak("وضع المشهد الهادئ — استمتع بأجواء المحطة", 2400);
      }
    };
    if (cinemaBtn) {
      cinemaBtn.addEventListener("click", () => setCinemaMode(!document.body.classList.contains("is-cinema-mode")));
    }
    if (cinemaExitPill) {
      cinemaExitPill.addEventListener("click", () => setCinemaMode(false));
    }

    // Bus Runner 404 Mini-Game Modal
    const gameModal = document.getElementById("game-modal-backdrop");
    const gameClose = document.getElementById("game-close-btn");
    const openGameBtn = document.getElementById("open-game-btn");
    const boardGameBest = document.getElementById("board-game-best");
    const gameTouchJump = document.getElementById("game-touch-jump");
    const gameTouchDuck = document.getElementById("game-touch-duck");

    const syncBoardBestBadge = (bestVal) => {
      if (!boardGameBest) return;
      if (bestVal > 0) {
        boardGameBest.textContent = String(bestVal);
        boardGameBest.hidden = false;
      } else {
        boardGameBest.hidden = true;
      }
    };

    const gameSkinBtns = Array.from(document.querySelectorAll("[data-game-skin]"));
    const isGameSkinUnlocked = (skinId) => {
      if (skinId === "default") return true;
      if (skinId === "king") return discoveredEggs.includes("king") || (busGame && busGame.getBest() >= 150);
      if (skinId === "cool") return discoveredEggs.includes("vip") || discoveredEggs.includes("overdrive");
      if (skinId === "ninja") return discoveredEggs.includes("ninja");
      return false;
    };

    syncGameSkinsUi = () => {
      if (!busGame || gameSkinBtns.length === 0) return;
      let activeSkin = busGame.getSkin();
      if (!isGameSkinUnlocked(activeSkin)) {
        activeSkin = "default";
        busGame.setSkin("default");
      }
      gameSkinBtns.forEach((btn) => {
        const skinId = btn.getAttribute("data-game-skin") || "default";
        const unlocked = isGameSkinUnlocked(skinId);
        const active = skinId === activeSkin && unlocked;
        btn.classList.toggle("is-active", active);
        btn.classList.toggle("is-locked", !unlocked);
        btn.setAttribute("aria-pressed", String(active));
      });
    };

    const gameLbList = document.getElementById("game-lb-list");
    const gameLbStatus = document.getElementById("game-lb-status");

    const SKIN_ICONS = { king: "👑", cool: "🕶", ninja: "🥷", default: "🚌" };

    const renderGameLeaderboard = (rows) => {
      if (!gameLbList) return;
      gameLbList.innerHTML = "";
      if (!Array.isArray(rows) || rows.length === 0) {
        const emptyLi = document.createElement("li");
        emptyLi.className = "game-lb-empty";
        emptyLi.textContent = "سجّل 15+ نقطة لتتصدر لوحة المحطة العالمية!";
        gameLbList.appendChild(emptyLi);
        return;
      }
      rows.slice(0, 5).forEach((row, idx) => {
        const li = document.createElement("li");
        li.className = "game-lb-item" + (idx === 0 ? " is-top1" : "");
        const rankSpan = document.createElement("span");
        rankSpan.className = "game-lb-rank ltr-inline";
        rankSpan.textContent = "#" + (idx + 1);
        const nameSpan = document.createElement("span");
        nameSpan.className = "game-lb-name";
        nameSpan.textContent = (SKIN_ICONS[row.skin] || "🚌") + " " + (row.name || "زائر المحطة");
        const scoreSpan = document.createElement("strong");
        scoreSpan.className = "game-lb-score ltr-inline";
        scoreSpan.textContent = String(row.score || 0);
        li.appendChild(rankSpan);
        li.appendChild(nameSpan);
        li.appendChild(scoreSpan);
        gameLbList.appendChild(li);
      });
    };

    const getEffectiveApiBase = () => {
      try {
        if (dialogueCtrlRef && typeof dialogueCtrlRef.getEndpoint === "function") {
          const ep = dialogueCtrlRef.getEndpoint();
          if (ep && ep.url) return new URL(ep.url).origin;
        }
      } catch (_) {}
      return backendApiBase;
    };

    let dialogueCtrlRef = null;

    const loadGlobalLeaderboard = async () => {
      const apiBase = getEffectiveApiBase();
      if (!apiBase || typeof fetch !== "function") return;
      if (gameLbStatus) gameLbStatus.textContent = "جاري التحديث...";
      try {
        const res = await fetch(apiBase + "/leaderboard", { method: "GET" });
        if (!res.ok) throw new Error("HTTP " + res.status);
        const data = await res.json();
        if (data && data.ok) {
          renderGameLeaderboard(data.leaderboard || []);
          if (gameLbStatus) gameLbStatus.textContent = "مباشر · Cloudflare KV";
        }
      } catch (_) {
        if (gameLbStatus) gameLbStatus.textContent = "محلي";
      }
    };

    const submitScoreToGlobalLeaderboard = async (finalScore, skin) => {
      const apiBase = getEffectiveApiBase();
      if (!apiBase || finalScore < 15 || typeof fetch !== "function") return;
      const ticketInputEl = document.getElementById("ticket-name-input");
      const diagName = dialogueCtrlRef && typeof dialogueCtrlRef.getState === "function"
        ? dialogueCtrlRef.getState().userName
        : "";
      const playerName = (ticketInputEl && ticketInputEl.value.trim()) || diagName || "زائر المحطة";
      try {
        const res = await fetch(apiBase + "/leaderboard", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ name: playerName, score: finalScore, skin: skin || "default" }),
        });
        if (!res.ok) return;
        const data = await res.json();
        if (data && data.ok) {
          renderGameLeaderboard(data.leaderboard || []);
          if (gameLbStatus) gameLbStatus.textContent = "مباشر · Cloudflare KV";
          if (data.rank && data.rank <= 5) {
            showToast(toastEl, "دخلت الترتيب العالمي في المركز #" + data.rank + " 🏆");
          }
        }
      } catch (_) {}
    };

    if (global.BodGame && gameModal) {
      busGame = global.BodGame.createBusGame({
        canvas: document.getElementById("game-canvas"),
        scoreEl: document.getElementById("game-score"),
        bestEl: document.getElementById("game-best"),
        stateNoteEl: document.getElementById("game-state-note"),
        restartBtn: document.getElementById("game-restart-btn"),
        audio: audio,
        onFinish: function (finalScore, bestScore, isRecord, usedSkin) {
          syncBoardBestBadge(bestScore);
          if (bestScore >= 150) completeChallengeKind("game150");
          evaluateAchievements();
          if (isRecord && finalScore > 0) {
            mascot.celebrate("party", "كفو، رقم قياسي جديد باللعبة: " + finalScore + " نقطة");
            triggerEggBurst();
          }
          submitScoreToGlobalLeaderboard(finalScore, usedSkin);
        },
      });
      syncBoardBestBadge(busGame.getBest());
      syncGameSkinsUi();
      evaluateAchievements();
    }

    gameSkinBtns.forEach((btn) => {
      btn.addEventListener("click", () => {
        if (!busGame) return;
        const skinId = btn.getAttribute("data-game-skin") || "default";
        if (!isGameSkinUnlocked(skinId)) {
          audio.playHoverTick();
          const lockHints = {
            king: "يُفتح باكتشاف سر الملك أو تسجيل 150 نقطة باللعبة",
            cool: "يُفتح باكتشاف هالة VIP (10 نقرات على بود) أو وضع OVERDRIVE",
            ninja: "يُفتح باكتشاف سر النينجا في المحطة",
          };
          showToast(toastEl, lockHints[skinId] || "مظهر مقفل — استكشف المحطة");
          return;
        }
        audio.playClickConfirm();
        busGame.setSkin(skinId);
        syncGameSkinsUi();
      });
    });

    if (gameTouchJump && busGame) {
      gameTouchJump.addEventListener("pointerdown", (e) => {
        e.preventDefault();
        busGame.jump();
      });
    }
    if (gameTouchDuck && busGame) {
      gameTouchDuck.addEventListener("pointerdown", (e) => {
        e.preventDefault();
        busGame.setDuck(true);
      });
      const releaseDuck = () => busGame.setDuck(false);
      gameTouchDuck.addEventListener("pointerup", releaseDuck);
      gameTouchDuck.addEventListener("pointercancel", releaseDuck);
      gameTouchDuck.addEventListener("pointerleave", releaseDuck);
    }

    const openGameModal = (triggerEl) => {
      if (!gameModal || !busGame) return;
      busGame.open();
      modalCtrl.open(gameModal, gameClose, triggerEl || openGameBtn);
      audio.playClickConfirm();
      mascot.speak("تحدي رصيف بود جاهز — ورنا أعلى رقم تجيبه", 2400);
      loadGlobalLeaderboard();
    };

    const closeGameModal = () => {
      if (busGame) busGame.close();
      modalCtrl.close(gameModal);
    };

    if (openGameBtn) openGameBtn.addEventListener("click", () => openGameModal(openGameBtn));
    if (gameClose) gameClose.addEventListener("click", closeGameModal);
    if (gameModal) {
      gameModal.addEventListener("click", (e) => {
        if (e.target === gameModal) closeGameModal();
      });
    }

    // Visitor Boarding Pass Studio Modal
    const ticketModal = document.getElementById("ticket-modal-backdrop");
    const ticketClose = document.getElementById("ticket-close-btn");
    const openTicketBtn = document.getElementById("open-ticket-btn");
    const hudTicketBtn = document.getElementById("hud-ticket-btn");
    const heroTicketBtn = document.getElementById("hero-ticket-btn");
    let ticketStudio = null;

    const getEarnedTicketBadges = () => {
      const list = [];
      if (discoveredEggs.includes("overdrive")) list.push("OVERDRIVE");
      if (discoveredEggs.includes("vip")) list.push("VIP");
      if (discoveredEggs.includes("king")) list.push("KING");
      if (busGame && busGame.getBest() >= 150) list.push("RUNNER 150+");
      if (eggCatalog.length > 0 && discoveredEggs.length >= eggCatalog.length) list.push("35/35");
      if (sessionFlags.challengeCompleted) list.push("CHALLENGER");
      return list.slice(0, 4);
    };

    if (global.BodTicket && ticketModal) {
      ticketStudio = global.BodTicket.createTicketStudio({
        canvas: document.getElementById("ticket-canvas"),
        nameInput: document.getElementById("ticket-name-input"),
        themeBtns: ticketModal.querySelectorAll("[data-ticket-theme]"),
        poseBtns: ticketModal.querySelectorAll("[data-ticket-pose]"),
        downloadBtn: document.getElementById("ticket-download-btn"),
        shareBtn: document.getElementById("ticket-share-btn"),
        getInfo: function () {
          return {
            rankTitle: achievements ? achievements.getRankTitle() : "زائر جديد",
            bestScore: busGame ? busGame.getBest() : 0,
            eggsCount: discoveredEggs.length,
            totalEggs: eggCatalog.length,
            visitCount: visitCount,
            badges: getEarnedTicketBadges(),
            stationUrl: getCleanStationUrl(stationFallbackUrl),
          };
        },
        onDownload: function () {
          sessionFlags.ticketDownloaded = true;
          safeSetStorage("bodreal_ticket_downloaded_v1", "1");
          completeChallengeKind("ticket");
          evaluateAchievements();
          audio.playClickConfirm();
          showToast(toastEl, "تم تحميل بطاقة الزائر للمحطة");
          mascot.speak("بطاقتك الرسمية جاهزة — شاركها معنا", 2400);
        },
        onShareFallback: function () {
          showToast(toastEl, "تم حفظ البطاقة كصورة PNG لتشاركها في منصاتك");
        },
      });
    }

    const openTicketModal = (triggerEl) => {
      if (!ticketModal || !ticketStudio) return;
      ticketStudio.render();
      modalCtrl.open(ticketModal, document.getElementById("ticket-name-input"), triggerEl || openTicketBtn);
      audio.playClickConfirm();
      mascot.speak("اكتب اسمك واطبع بطاقة الزائر لمحطة بود", 2400);
    };

    if (openTicketBtn) openTicketBtn.addEventListener("click", () => openTicketModal(openTicketBtn));
    if (hudTicketBtn) hudTicketBtn.addEventListener("click", () => openTicketModal(hudTicketBtn));
    if (heroTicketBtn) heroTicketBtn.addEventListener("click", () => openTicketModal(heroTicketBtn));
    if (ticketClose) ticketClose.addEventListener("click", () => modalCtrl.close(ticketModal));
    if (ticketModal) {
      ticketModal.addEventListener("click", (e) => {
        if (e.target === ticketModal) modalCtrl.close(ticketModal);
      });
    }

    // Bus-Stop Next Stream Departure Board
    const departureRail = document.getElementById("departure-rail");
    const departureTitle = document.getElementById("departure-title");
    const departureSlot = document.getElementById("departure-slot");
    const departureCountdown = document.getElementById("departure-countdown");
    const departureLiveCta = document.getElementById("departure-live-cta");

    const computeNextStreamSlot = () => {
      const sched = config.schedule || {};
      const nowMs = Date.now();
      if (sched.nextStreamIso) {
        const customDt = new Date(sched.nextStreamIso);
        if (!Number.isNaN(customDt.getTime()) && customDt.getTime() > nowMs) {
          return { date: customDt, label: sched.label || "البث القادم" };
        }
      }
      const offsetHours = typeof sched.timezoneOffsetHours === "number" ? sched.timezoneOffsetHours : 3;
      const slots = Array.isArray(sched.slots) && sched.slots.length > 0
        ? sched.slots
        : [{ day: 6, hour: 21, minute: 0, label: "السبت 9:00 م" }];

      const offsetMs = offsetHours * 3600000;
      const localNow = new Date(nowMs + offsetMs);
      let bestCandidate = null;
      let bestLabel = "";

      for (let addDays = 0; addDays <= 7; addDays += 1) {
        const probe = new Date(localNow.getTime() + addDays * 86400000);
        const wd = probe.getUTCDay();
        for (let i = 0; i < slots.length; i += 1) {
          const sl = slots[i];
          if (sl.day !== wd) continue;
          const utcMs = Date.UTC(
            probe.getUTCFullYear(),
            probe.getUTCMonth(),
            probe.getUTCDate(),
            sl.hour,
            sl.minute || 0,
            0
          ) - offsetMs;
          if (utcMs > nowMs + 5000) {
            if (!bestCandidate || utcMs < bestCandidate.getTime()) {
              bestCandidate = new Date(utcMs);
              bestLabel = sl.label || "البث القادم";
            }
          }
        }
      }
      return { date: bestCandidate, label: bestLabel || "السبت 9:00 م" };
    };

    const formatCountdown = (diffMs) => {
      const totalSec = Math.max(0, Math.floor(diffMs / 1000));
      const days = Math.floor(totalSec / 86400);
      const hrs = Math.floor((totalSec % 86400) / 3600);
      const mins = Math.floor((totalSec % 3600) / 60);
      const secs = totalSec % 60;
      const hms = String(hrs).padStart(2, "0") + ":" + String(mins).padStart(2, "0") + ":" + String(secs).padStart(2, "0");
      return days > 0 ? days + "d " + hms : hms;
    };

    updateDepartureBoard = (overrideKickState) => {
      if (!departureRail) return;
      const kState = overrideKickState || (kickMonitorRef ? kickMonitorRef.getState() : null);
      const isLive = Boolean((kState && kState.isLive) || config.profile.streamStatus === "live");
      departureRail.classList.toggle("is-live", isLive);

      if (isLive) {
        if (departureTitle) departureTitle.textContent = "الباص وصل — البث المباشر على Kick شغّال الآن";
        if (departureSlot) {
          departureSlot.textContent = kState && kState.viewers > 0
            ? (formatCompactNumber(kState.viewers) + " مشاهد")
            : "مباشر الآن";
        }
        if (departureCountdown) departureCountdown.hidden = true;
        if (departureLiveCta) {
          departureLiveCta.hidden = false;
          departureLiveCta.setAttribute("href", (kState && kState.channelUrl) || config.routes.kick.url);
        }
        return;
      }

      const nextInfo = computeNextStreamSlot();
      if (departureTitle) departureTitle.textContent = "الرحلة القادمة للبث";
      if (departureSlot) departureSlot.textContent = nextInfo.label;
      if (departureLiveCta) departureLiveCta.hidden = true;
      if (departureCountdown) {
        departureCountdown.hidden = false;
        departureCountdown.textContent = nextInfo.date
          ? formatCountdown(nextInfo.date.getTime() - Date.now())
          : "قريبًا";
      }
    };

    updateDepartureBoard(null);
    window.setInterval(() => updateDepartureBoard(null), 1000);

    // Direct Live AI Chat with Bod (bounded to Gaming, Kick Streams & @BodRealYT)
    const speechChipsRow = document.getElementById("speech-chips-row");
    const speechAiBadge = document.getElementById("speech-ai-badge");
    const speechBackendBar = document.getElementById("speech-backend-bar");
    const speechBackendInput = document.getElementById("speech-backend-input");
    const speechBackendSave = document.getElementById("speech-backend-save");
    const speechBackendClear = document.getElementById("speech-backend-clear");
    const speechBoxEl = document.getElementById("mascot-speech");
    const speechStateEl = document.getElementById("speech-state");
    const speechUserEcho = document.getElementById("speech-user-echo");
    const speechChatForm = document.getElementById("speech-chat-form");
    const speechChatInput = document.getElementById("speech-chat-input");
    const speechChatSend = document.getElementById("speech-chat-send");
    let recommendedVideoRef = null;
    let isChatBusy = false;

    const setUserChatEcho = (label) => {
      if (!speechUserEcho) return;
      if (!label) {
        speechUserEcho.hidden = true;
        speechUserEcho.textContent = "";
        return;
      }
      speechUserEcho.textContent = "أنت: " + label;
      speechUserEcho.hidden = false;
    };

    if (speechChipsRow && global.BodDialogue) {
      const updateAiBadgeUi = (mode, info) => {
        if (!speechAiBadge) return;
        const isLive = mode === "ai" || (info && info.ok && info.configured);
        speechAiBadge.classList.toggle("is-live", Boolean(isLive));
        if (isLive) {
          const prov = info && info.provider ? info.provider : "AI";
          speechAiBadge.textContent = "AI متصل";
          speechAiBadge.title = "متصل بخادم الذكاء الاصطناعي (" + prov + (info && info.model ? " · " + info.model : "") + ")";
        } else if (info && info.ok && !info.configured) {
          speechAiBadge.textContent = "بلا مفتاح AI";
          speechAiBadge.title = "السيرفر شغّال لكن ينقصه تفعيل الذكاء الاصطناعي";
        } else {
          speechAiBadge.textContent = "غير متصل";
          speechAiBadge.title = "تعذر الاتصال بالذكاء الاصطناعي حاليًا — اضغط لفحص أو تعديل الرابط";
        }
      };

      const chatUiHooks = {
        onPending: (pending) => {
          isChatBusy = Boolean(pending);
          if (speechBoxEl) speechBoxEl.classList.toggle("is-thinking", isChatBusy);
          if (speechChatInput) speechChatInput.disabled = isChatBusy;
          if (speechChatSend) speechChatSend.disabled = isChatBusy;
          if (speechNextBtn) speechNextBtn.disabled = isChatBusy;
          if (speechStateEl && isChatBusy) speechStateEl.textContent = "يفكّر...";
        },
        onModeChange: (mode, info) => {
          updateAiBadgeUi(mode, info);
          if (info && info.reason === "MISSING_API_KEY") {
            showToast(toastEl, "السيرفر شغّال لكن ينقصه تفعيل مفتاح AI");
          }
        },
      };

      const renderDialogueChoices = (choices) => {
        speechChipsRow.innerHTML = "";
        (choices || []).forEach((ch, idx) => {
          const btn = document.createElement("button");
          btn.type = "button";
          btn.className = "speech-chip-btn" +
            (ch.style === "action" ? " speech-chip-btn--action" : ch.style === "muted" ? " speech-chip-btn--muted" : "");
          btn.style.animationDelay = (idx * 35) + "ms";
          btn.textContent = ch.label;
          btn.addEventListener("click", () => {
            if (isChatBusy) return;
            const isNavBack = ch.style === "muted" && (ch.next === "root" || ch.label === "القائمة الرئيسية");
            setUserChatEcho(isNavBack ? "" : (ch.retryLast ? "إعادة المحاولة" : ch.label));
            dialogueCtrl.handleChoice(ch, renderDialogueChoices, chatUiHooks);
          });
          speechChipsRow.appendChild(btn);
        });
      };

      const dialogueCtrl = global.BodDialogue.createDialogueController({
        mascot: mascot,
        audio: audio,
        getContext: () => ({
          kickLive: kickMonitorRef ? kickMonitorRef.getState() : null,
          visitCount: visitCount,
          globalVisits: globalVisitsCount,
          eggsCount: discoveredEggs.length,
          bestScore: busGame ? busGame.getBest() : 0,
          weather: atmosphere ? atmosphere.getMode() : "rain",
        }),
        onAction: (actionName, payload) => {
          if (actionName === "open_secrets") {
            openSecretPass(speechChipsRow, "secrets");
            return null;
          }
          if (actionName === "open_game") {
            openGameModal(speechChipsRow);
            return null;
          }
          if (actionName === "open_ticket") {
            openTicketModal(speechChipsRow);
            return null;
          }
          if (actionName === "open_analytics") {
            openAnalyticsModal("youtube", speechChipsRow);
            return null;
          }
          if (actionName === "open_analytics_kick") {
            openAnalyticsModal("kick", speechChipsRow);
            return null;
          }
          if (actionName === "remember_name" && payload && payload.name) {
            const nameInputEl = document.getElementById("ticket-name-input");
            if (nameInputEl && !nameInputEl.value.trim()) {
              nameInputEl.value = payload.name;
            }
            return null;
          }
          if (actionName === "visitor_summary") {
            const dState = payload && payload.state ? payload.state : {};
            const who = dState.userName ? ("يا " + dState.userName) : "يا ضيف المحطة";
            const best = busGame ? busGame.getBest() : 0;
            const rank = achievements ? achievements.getRankTitle() : "زائر جديد";
            return {
              customNode: {
                line: "ملفك الآن " + who + ": الزيارة رقم #" + visitCount + "، كشفت " + discoveredEggs.length + "/" + eggCatalog.length + " سر، أعلى رقم لك " + best + " نقطة، ورتبتك «" + rank + "» 🏆",
                face: "cool",
                prop: "heart",
                move: "wave",
                badge: "#" + visitCount,
                choices: [
                  { label: "افتح بطاقة الزائر 🎫", action: "open_ticket", next: "after_action" },
                  { label: "سجل الأسرار الـ 35", action: "open_secrets", next: "after_action" },
                  { label: "رجوع", next: "root_pack_2", style: "muted" },
                ],
              },
            };
          }
          if (actionName === "cycle_radio") {
            const nextCh = audio.cycleMusicChannel();
            if (!audio.isMusicEnabled()) audio.setMusicEnabled(true);
            sessionFlags.soundUsed = true;
            evaluateAchievements();
            syncAudioUi();
            return {
              customNode: {
                line: "شغّلنا موجة «" + (nextCh && nextCh.label ? nextCh.label : "Lo-Fi") + "» في راديو المحطة 🎵",
                face: "hyped",
                prop: "notes",
                move: "vibe",
                badge: nextCh && nextCh.label ? nextCh.label : "RADIO",
                choices: [
                  { label: "بدّل القناة بعد", action: "cycle_radio" },
                  { label: "رجوع للأجواء", next: "station_vibe_menu" },
                  { label: "البداية", next: "root", style: "muted" },
                ],
              },
            };
          }
          if (actionName === "weather_storm") {
            applyWeatherMode("storm", true);
            return null;
          }
          if (actionName === "weather_rain") {
            applyWeatherMode("rain", true);
            return null;
          }
          if (actionName === "weather_calm") {
            applyWeatherMode("calm", true);
            return null;
          }
          if (actionName === "egg_party") {
            triggerEggById("party");
            return null;
          }
          if (actionName === "egg_cat") {
            triggerEggById("cat");
            return null;
          }
          if (actionName === "play_arcade") {
            audio.setMusicChannel("arcade");
            if (!audio.isMusicEnabled()) audio.setMusicEnabled(true);
            sessionFlags.soundUsed = true;
            evaluateAchievements();
            syncAudioUi();
            return {
              customNode: {
                line: "شغّلنا قناة 8-Bit الأسطورية بالمحطة — استمتع!",
                face: "hyped",
                prop: "notes",
                move: "vibe",
                choices: [
                  { label: "حوّل إلى Synth", action: "play_synth", next: "after_action" },
                  { label: "نكمّل سوالف", next: "fun_quiz_2" },
                  { label: "البداية", next: "root", style: "muted" },
                ],
              },
            };
          }
          if (actionName === "play_synth") {
            audio.setMusicChannel("synth");
            if (!audio.isMusicEnabled()) audio.setMusicEnabled(true);
            syncAudioUi();
            return null;
          }
          if (actionName === "play_lofi") {
            audio.setMusicChannel("lofi");
            if (!audio.isMusicEnabled()) audio.setMusicEnabled(true);
            sessionFlags.soundUsed = true;
            evaluateAchievements();
            syncAudioUi();
            return null;
          }
          if (actionName === "egg_coffee") {
            triggerEggById("coffee");
            return null;
          }
          if (actionName === "egg_blackout") {
            triggerEggById("blackout");
            return null;
          }
          if (actionName === "call_bus") {
            triggerMidnightBus();
            return null;
          }
          if (actionName === "do_flip") {
            mascot.playMove("flip", "شقلبة 360 لعيون الشات!", "360°", "amber", "شقلبة", "wink");
            unlockEasterEgg("flip");
            return null;
          }
          if (actionName === "do_moonwalk") {
            mascot.playMove("moonwalk", "مايكل بودسون يعيد الرقصة على الرصيف!", "MOON", "gold", "رقصة", "cool", "notes");
            unlockEasterEgg("moonwalk");
            return null;
          }
          if (actionName === "surprise_clip") {
            if (surpriseClipBtn) surpriseClipBtn.click();
            return null;
          }
          if (actionName === "recommend_video") {
            const statsVids = (global.BOD_CHANNEL_STATS && global.BOD_CHANNEL_STATS.youtube && global.BOD_CHANNEL_STATS.youtube.videos) || [];
            const latestRec = (global.BOD_LATEST_VIDEO && global.BOD_LATEST_VIDEO.recent) || [];
            const pool = statsVids.length > 0 ? statsVids : latestRec;
            if (pool.length > 0) {
              recommendedVideoRef = pool[Math.floor(Math.random() * pool.length)];
              applyYoutubeCardVideo(recommendedVideoRef, config.routes);
              return {
                customNode: {
                  line: "أرشح لك مقطع «" + recommendedVideoRef.title + "» — متابعة ممتعة!",
                  face: "happy",
                  move: "nod",
                  badge: "مقطع",
                  choices: [
                    { label: "شغّل المقترح ▶", action: "watch_recommended", style: "action", next: "after_action" },
                    { label: "رشّح لي غيره", action: "recommend_video" },
                    { label: "البداية", next: "root", style: "muted" },
                  ],
                },
              };
            }
            return {
              customNode: {
                line: "تقدر تشيّك على قناة BOD YT لمشاهدة كل المقاطع!",
                face: "happy",
                choices: [
                  { label: "افتح يوتيوب", action: "open_yt_channel", style: "action", next: "after_action" },
                  { label: "البداية", next: "root", style: "muted" },
                ],
              },
            };
          }
          if (actionName === "watch_recommended" && recommendedVideoRef) {
            if (window.location.protocol.startsWith("http") && theaterModal) {
              selectTheaterVideo(recommendedVideoRef);
              modalCtrl.open(theaterModal, theaterClose, speechChipsRow);
            } else if (recommendedVideoRef.url) {
              window.open(recommendedVideoRef.url, "_blank", "noopener,noreferrer");
            }
            return null;
          }
          if (actionName === "open_yt_channel") {
            window.open(config.routes.youtube.url, "_blank", "noopener,noreferrer");
            return null;
          }
          if (actionName === "give_challenge") {
            const options = [
              {
                kind: "game150",
                done: busGame && busGame.getBest() >= 150,
                text: "تحدّيتك! سجّل 150 نقطة أو أكثر في لعبة تحدي رصيف بود",
                cta: "ابدأ اللعبة الحين",
                runAction: "open_game",
              },
              {
                kind: "blackout",
                done: discoveredEggs.includes("blackout"),
                text: "تحدّيتك! طفي كهرباء المحطة (اضغط على الساعة فوق 3 مرات متتالية!)",
                cta: "سجل الأسرار",
                runAction: "open_secrets",
              },
              {
                kind: "ticket",
                done: sessionFlags.ticketDownloaded,
                text: "تحدّيتك! صمّم وحمّل بطاقة الزائر باسمك الآن",
                cta: "صمّم بطاقتك",
                runAction: "open_ticket",
              },
              {
                kind: "eggs5",
                done: discoveredEggs.length >= 5,
                text: "تحدّيتك! اكتشف 5 أسرار في المحطة وافتح نظام الإنجازات",
                cta: "افتح سجل الأسرار",
                runAction: "open_secrets",
              },
            ];
            const pending = options.filter((o) => !o.done);
            const chosen = (pending.length > 0 ? pending : options)[Math.floor(Math.random() * (pending.length > 0 ? pending.length : options.length))];
            activeChallenge = chosen;
            liveChallengeTarget = chosen;
            return {
              customNode: {
                line: chosen.text,
                face: "hyped",
                prop: "sparks",
                move: "wave",
                badge: "تحدي",
                choices: [
                  { label: chosen.cta, action: "run_active_challenge", style: "action", next: "after_action" },
                  { label: "تحدي ثاني", action: "give_challenge" },
                  { label: "البداية", next: "root", style: "muted" },
                ],
              },
            };
          }
          if (actionName === "run_active_challenge" && liveChallengeTarget) {
            if (liveChallengeTarget.runAction === "open_game") openGameModal(speechChipsRow);
            else if (liveChallengeTarget.runAction === "open_ticket") openTicketModal(speechChipsRow);
            else openSecretPass(speechChipsRow, "secrets");
            return null;
          }
          if (actionName === "check_schedule") {
            const kState = kickMonitorRef ? kickMonitorRef.getState() : null;
            if (kState && kState.isLive) {
              return {
                customNode: {
                  line: "البث شغّال الحين على Kick — حيّاك الشات نلعب ونسولف!",
                  face: "hyped",
                  prop: "sparks",
                  move: "wave",
                  badge: "LIVE",
                  choices: [
                    { label: "ادخل البث الآن", action: "open_kick_live", style: "action", next: "after_action" },
                    { label: "البداية", next: "root", style: "muted" },
                  ],
                },
              };
            }
            const nextInfo = computeNextStreamSlot();
            const left = nextInfo.date ? formatCountdown(nextInfo.date.getTime() - Date.now()) : "قريبًا";
            return {
              customNode: {
                line: "الرحلة القادمة للبث (" + nextInfo.label + ") — باقي " + left + " تقريباً!",
                face: "happy",
                move: "peek",
                badge: "جدول",
                choices: [
                  { label: "تحليلات Kick والـ VODs", action: "open_analytics_kick", style: "action", next: "after_action" },
                  { label: "كمّل سوالف", next: "about_channel" },
                  { label: "البداية", next: "root", style: "muted" },
                ],
              },
            };
          }
          if (actionName === "open_kick_live") {
            window.open(config.routes.kick.url, "_blank", "noopener,noreferrer");
            return null;
          }
          return null;
        },
      });

      dialogueCtrlRef = dialogueCtrl;
      renderDialogueChoices(dialogueCtrl.getChoices());

      if (speechChatForm && speechChatInput) {
        speechChatForm.addEventListener("submit", (e) => {
          e.preventDefault();
          if (isChatBusy) return;
          const msg = speechChatInput.value.trim();
          if (!msg) return;
          setUserChatEcho(msg);
          speechChatInput.value = "";
          dialogueCtrl.submitUserMessage(msg, renderDialogueChoices, chatUiHooks);
        });
      }

      if (speechNextBtn) {
        const aiQuickPrompts = [
          "وش خوش لعبة نجربها في البث الجاي على Kick؟",
          "وش أخبار قناة @BodRealYT وبثوثنا هالأسبوع؟",
          "اقترح لنا تحدي قيمنق يبيله فزعة أو لعبة إندي رهيبة",
          "رشّح لي مقطع من قناة بود يوسع الصدر",
        ];
        let promptIdx = 0;
        speechNextBtn.addEventListener("click", () => {
          if (isChatBusy) return;
          const chosenPrompt = aiQuickPrompts[promptIdx % aiQuickPrompts.length];
          promptIdx += 1;
          setUserChatEcho(chosenPrompt);
          dialogueCtrl.submitUserMessage(chosenPrompt, renderDialogueChoices, chatUiHooks);
        });
      }

      if (speechAiBadge && speechBackendBar) {
        speechAiBadge.addEventListener("click", () => {
          const willOpen = speechBackendBar.hidden;
          speechBackendBar.hidden = !willOpen;
          speechAiBadge.setAttribute("aria-expanded", String(willOpen));
          if (willOpen && speechBackendInput) {
            const ep = dialogueCtrl.getEndpoint();
            if (!speechBackendInput.value && ep && ep.url) {
              speechBackendInput.value = ep.url;
            }
            speechBackendInput.focus();
          }
        });
      }

      if (speechBackendSave && speechBackendInput) {
        speechBackendSave.addEventListener("click", async () => {
          const res = dialogueCtrl.setCustomEndpoint(speechBackendInput.value);
          if (!res.ok) {
            showToast(toastEl, res.error || "الرابط غير صالح");
            return;
          }
          if (res.cleared) {
            const resetEp = dialogueCtrl.getEndpoint();
            speechBackendBar.hidden = true;
            if (resetEp && resetEp.url) {
              const resetHealth = await dialogueCtrl.checkBackendHealth(resetEp.url);
              updateAiBadgeUi(resetHealth.ok && resetHealth.configured ? "ai" : "offline", resetHealth);
            } else {
              updateAiBadgeUi("offline");
            }
            showToast(toastEl, "تمت العودة للخادم الافتراضي");
            return;
          }
          const health = await dialogueCtrl.checkBackendHealth(res.url);
          if (health.ok && health.configured) {
            updateAiBadgeUi("ai", health);
            speechBackendBar.hidden = true;
            if (speechAiBadge) speechAiBadge.setAttribute("aria-expanded", "false");
            showToast(toastEl, "تم الربط بخادم AI بنجاح (" + health.provider + ")");
            mascot.playMove("wave", "حياك الله! متصلين بالذكاء الاصطناعي — سولف معي في الألعاب والبثوث على كيف كيفك!", "AI", "amber", "متصل", "hyped", "sparks");
          } else if (health.ok && !health.configured) {
            updateAiBadgeUi("offline", health);
            showToast(toastEl, "الخادم استجاب لكن ينقصه تفعيل مفتاح AI");
          } else {
            updateAiBadgeUi("offline");
            showToast(toastEl, "تعذر الوصول للخادم — تأكد من الرابط أو الاتصال");
          }
        });
      }

      if (speechBackendClear) {
        speechBackendClear.addEventListener("click", async () => {
          dialogueCtrl.setCustomEndpoint("");
          if (speechBackendInput) speechBackendInput.value = "";
          if (speechBackendBar) speechBackendBar.hidden = true;
          if (speechAiBadge) speechAiBadge.setAttribute("aria-expanded", "false");
          const defaultEp = dialogueCtrl.getEndpoint();
          if (defaultEp && defaultEp.url) {
            const h = await dialogueCtrl.checkBackendHealth(defaultEp.url);
            updateAiBadgeUi(h && h.ok && h.configured ? "ai" : "offline", h);
          } else {
            updateAiBadgeUi("offline");
          }
          showToast(toastEl, "تمت استعادة رابط خادم الـ AI الافتراضي");
        });
      }

      // فحص صامت لحالة الباك-إند وتسجيل زيارة المحطة العالمية عبر Cloudflare KV
      const bootEp = dialogueCtrl.getEndpoint();
      const activeApiOrigin = (bootEp && bootEp.url)
        ? new URL(bootEp.url).origin
        : backendApiBase;
      if (bootEp && bootEp.url) {
        dialogueCtrl.checkBackendHealth(bootEp.url).then((h) => {
          if (h && h.ok && h.configured) {
            updateAiBadgeUi("ai", h);
            if (typeof h.totalVisits === "number" && h.totalVisits > 0) {
              globalVisitsCount = h.totalVisits;
              if (departureGlobalPill) {
                departureGlobalPill.textContent = "زوار المحطة: " + formatCompactNumber(h.totalVisits);
                departureGlobalPill.hidden = false;
              }
            }
          } else {
            updateAiBadgeUi("offline", h);
          }
        }).catch(() => {
          updateAiBadgeUi("offline");
        });
      } else {
        updateAiBadgeUi("offline");
      }

      if (activeApiOrigin && typeof fetch === "function") {
        let alreadyCounted = false;
        try {
          alreadyCounted = window.sessionStorage && window.sessionStorage.getItem("bodreal_visit_counted_v1") === "1";
          if (!alreadyCounted && window.sessionStorage) {
            window.sessionStorage.setItem("bodreal_visit_counted_v1", "1");
          }
        } catch (_) {}
        const statPath = alreadyCounted ? "/stats" : "/visit";
        fetch(activeApiOrigin + statPath, {
          method: alreadyCounted ? "GET" : "POST",
        })
          .then((r) => (r.ok ? r.json() : null))
          .then((data) => {
            if (data && data.ok && typeof data.totalVisits === "number") {
              globalVisitsCount = data.totalVisits;
              if (departureGlobalPill && data.totalVisits > 0) {
                departureGlobalPill.textContent = "زوار المحطة: " + formatCompactNumber(data.totalVisits);
                departureGlobalPill.hidden = false;
              }
            }
          })
          .catch(() => {});
      }
    }

    // Clips & Highlights Shelf + Surprise Me
    const highlightsGrid = document.getElementById("highlights-grid");
    const surpriseClipBtn = document.getElementById("surprise-clip-btn");

    const buildHighlightsPool = () => {
      const items = [];
      const statsRoot = global.BOD_CHANNEL_STATS || {};
      const ytVideos = (statsRoot.youtube && Array.isArray(statsRoot.youtube.videos) && statsRoot.youtube.videos) ||
        (global.BOD_LATEST_VIDEO && Array.isArray(global.BOD_LATEST_VIDEO.recent) ? global.BOD_LATEST_VIDEO.recent : []);
      const liveKick = analyticsCtrl ? analyticsCtrl.getKickData() : null;
      const kickSnap = statsRoot.kick || {};
      const kickClips = (liveKick && Array.isArray(liveKick.clips) && liveKick.clips) || [];
      const kickVods = (liveKick && Array.isArray(liveKick.recentVods) && liveKick.recentVods) ||
        (Array.isArray(kickSnap.recentVods) ? kickSnap.recentVods : []);

      ytVideos.slice(0, 4).forEach((v) => {
        items.push({
          platform: "yt",
          badge: "YT",
          title: v.title || "مقطع يوتيوب",
          meta: (typeof v.views === "number" ? formatCompactNumber(v.views) + " مشاهدة" : "يوتيوب") +
            (v.publishedAt ? " · " + formatRelativeArabicDate(v.publishedAt) : ""),
          thumb: v.thumbnail || ("https://i.ytimg.com/vi/" + encodeURIComponent(v.videoId) + "/mqdefault.jpg"),
          video: v,
        });
      });

      kickClips.slice(0, 3).forEach((c) => {
        items.push({
          platform: "kick",
          badge: "CLIP",
          title: c.title || "لقطة Kick",
          meta: (c.views > 0 ? formatCompactNumber(c.views) + " مشاهدة" : "لقطة مميزة") +
            (c.createdAt ? " · " + formatRelativeArabicDate(parseTimestampSafe(c.createdAt)) : ""),
          thumb: c.thumbnail || "./assets/banner-strip.jpg",
          url: c.url || config.routes.kick.url,
        });
      });

      kickVods.slice(0, 3).forEach((vod) => {
        items.push({
          platform: "kick",
          badge: "VOD",
          title: vod.title || "بث مسجل على Kick",
          meta: (vod.durationMs > 0 ? formatShortDuration(vod.durationMs) + " · " : "") +
            formatCompactNumber(Number(vod.views) || 0) + " مشاهدة",
          thumb: "./assets/banner-strip.jpg",
          url: vod.id ? ("https://kick.com/bodrealyt/videos/" + encodeURIComponent(vod.id)) : config.routes.kick.url,
        });
      });

      return items;
    };

    const launchHighlightItem = (item, triggerEl) => {
      if (!item) return;
      audio.playClickConfirm();
      if (item.platform === "yt" && item.video) {
        applyYoutubeCardVideo(item.video, config.routes);
        if (window.location.protocol.startsWith("http") && theaterModal) {
          selectTheaterVideo(item.video);
          modalCtrl.open(theaterModal, theaterClose, triggerEl);
          mascot.speak("استمتع بمشاهدة «" + item.title + "»", 2400);
          return;
        }
        if (item.video.url) window.open(item.video.url, "_blank", "noopener,noreferrer");
      } else if (item.url) {
        window.open(item.url, "_blank", "noopener,noreferrer");
      }
    };

    renderHighlightsShelf = () => {
      if (!highlightsGrid) return;
      const pool = buildHighlightsPool();
      const ytSlice = pool.filter((x) => x.platform === "yt").slice(0, 2);
      const kickSlice = pool.filter((x) => x.platform === "kick").slice(0, 2);
      const chosen = [].concat(ytSlice, kickSlice);
      if (chosen.length < 4) {
        pool.forEach((x) => {
          if (chosen.length < 4 && !chosen.includes(x)) chosen.push(x);
        });
      }

      highlightsGrid.innerHTML = "";
      chosen.forEach((item) => {
        const card = document.createElement("button");
        card.type = "button";
        card.className = "highlight-card";

        const thumbWrap = document.createElement("div");
        thumbWrap.className = "highlight-thumb-wrap";
        const img = document.createElement("img");
        img.src = item.thumb;
        img.alt = "";
        img.loading = "lazy";
        img.decoding = "async";
        img.onerror = function () {
          img.onerror = null;
          img.src = "./assets/banner-strip.jpg";
        };
        const badge = document.createElement("span");
        badge.className = "highlight-badge" + (item.platform === "kick" ? " is-kick" : "");
        badge.textContent = item.badge;
        thumbWrap.appendChild(img);
        thumbWrap.appendChild(badge);

        const copy = document.createElement("div");
        copy.className = "highlight-copy";
        const title = document.createElement("span");
        title.className = "highlight-title";
        title.textContent = item.title;
        const meta = document.createElement("span");
        meta.className = "highlight-meta";
        meta.textContent = item.meta;
        copy.appendChild(title);
        copy.appendChild(meta);

        card.appendChild(thumbWrap);
        card.appendChild(copy);
        card.addEventListener("click", () => launchHighlightItem(item, card));
        highlightsGrid.appendChild(card);
      });
    };

    renderHighlightsShelf();
    if (surpriseClipBtn) {
      surpriseClipBtn.addEventListener("click", () => {
        const pool = buildHighlightsPool();
        if (pool.length === 0) return;
        const pick = pool[Math.floor(Math.random() * pool.length)];
        triggerEggBurst();
        launchHighlightItem(pick, surpriseClipBtn);
      });
    }

    // Quick Command Palette Modal (Ctrl+K — strictly public navigation/tools, zero Easter Egg spoilers)
    const paletteModal = document.getElementById("palette-modal-backdrop");
    const paletteClose = document.getElementById("palette-close-btn");
    const paletteSearch = document.getElementById("palette-search-input");
    const paletteList = document.getElementById("palette-list");
    const openPaletteBtn = document.getElementById("open-palette");

    const buildPaletteItems = () => {
      const items = [
        { title: "تحديثات المحطة الجديدة", sub: "عرض انترو التحديثات والجدول والأجواء", tag: "جديد", run: () => { if (updatesIntro) updatesIntro.open(openPaletteBtn); } },
        { title: "تصميم بطاقة الزائر (Boarding Pass)", sub: "أنشئ وحمّل بطاقة دخولك باسمك", tag: "Alt+T", run: () => openTicketModal(openPaletteBtn) },
        { title: "تشغيل لعبة المحطة (BOD Runner 404)", sub: "لعبة رصيف تفاعلية مع حفظ أعلى نتيجة", tag: "Alt+G", run: () => openGameModal(openPaletteBtn) },
        { title: "فاجئني بمقطع عشوائي", sub: "تشغيل مقطع مختار من يوتيوب أو Kick", tag: "Play", run: () => { if (surpriseClipBtn) surpriseClipBtn.click(); } },
        { title: "تبديل قناة الراديو (Lo-Fi / 8-Bit / Synth)", sub: "تغيير الموسيقى التوليدية للمحطة", tag: "Radio", run: () => cycleStationRadioChannel() },
        { title: "تحليل قناتي YouTube و Kick", sub: "عرض الإحصائيات وأداء أحدث المقاطع والبثوث", tag: "Alt+A", run: () => openAnalyticsModal("youtube", openPaletteBtn) },
        { title: "استوديو QR وروابط OBS", sub: "إنشاء باركود ونسخ ودجت البث المباشر", tag: "Alt+Q", run: () => openQRModal(openPaletteBtn) },
        { title: "وضع المشهد الهادئ (السينما)", sub: "إخفاء البطاقات والاستمتاع بأجواء المحطة", tag: "Alt+F", run: () => setCinemaMode(!document.body.classList.contains("is-cinema-mode")) },
        { title: "تشغيل / إيقاف راديو Lo-Fi الليلي", sub: "موسيقى هادئة مولدة برمجيًا بدون تحميل", tag: "Lo-Fi", run: () => toggleLofiRadio() },
        { title: "تشغيل / كتم صوت الأجواء", sub: "صوت المطر والرعد والتفاعل", tag: "Alt+M", run: () => toggleStationAudio() },
        { title: "الطقس: مطر ليل هادئ", sub: "تغيير أجواء المحطة إلى المطر", tag: "1", run: () => applyWeatherMode("rain", true) },
        { title: "الطقس: عاصفة مع برق", sub: "تغيير أجواء المحطة إلى عاصفة رعدية", tag: "2", run: () => applyWeatherMode("storm", true) },
        { title: "الطقس: غسق هادئ", sub: "أجواء هادئة بدون مطر", tag: "3", run: () => applyWeatherMode("calm", true) },
        { title: "سجل المحطة والإنجازات", sub: "متابعة تقدمك ونقاطك في المحطة", tag: "Alt+E", run: () => openSecretPass(secretTicketBtn) },
        { title: "فتح قناة YouTube (@BodRealYT)", sub: "الانتقال إلى القناة الرسمية", tag: "YouTube", run: () => window.open(config.routes.youtube.url, "_blank", "noopener,noreferrer") },
        { title: "فتح قناة Kick (bodrealyt)", sub: "صفحة البث المباشر على Kick", tag: "Kick", run: () => window.open(config.routes.kick.url, "_blank", "noopener,noreferrer") },
        { title: "فتح TikTok (@BodRealYT)", sub: "مقاطع قصيرة ولقطات البث", tag: "TikTok", run: () => window.open(config.routes.tiktok.url, "_blank", "noopener,noreferrer") },
        { title: "فتح Instagram (@BodRealYT)", sub: "الستوريات واليوميات", tag: "Instagram", run: () => window.open(config.routes.instagram.url, "_blank", "noopener,noreferrer") },
        { title: "فتح حساب X (@BodRealYT)", sub: "التحديثات والسوالف اليومية", tag: "X", run: () => window.open(config.routes.x.url, "_blank", "noopener,noreferrer") },
        { title: "نسخ المعرّف @BodRealYT", sub: "نسخ اسم الحساب الرسمي للحافظة", tag: "Copy", run: () => { if (copyHandleBtn) copyHandleBtn.click(); } },
      ];
      if (config.routes.discord && config.routes.discord.status === "active" && config.routes.discord.url) {
        items.splice(items.length - 1, 0, {
          title: "فتح مجتمع Discord",
          sub: "دخول سيرفر Bod Community الرسمي",
          tag: "Discord",
          run: () => window.open(config.routes.discord.url, "_blank", "noopener,noreferrer"),
        });
      }
      return items;
    };

    let paletteActiveIdx = 0;

    const updatePaletteSelection = () => {
      if (!paletteList) return;
      const nodes = Array.from(paletteList.querySelectorAll(".palette-item"));
      if (nodes.length === 0) return;
      if (paletteActiveIdx < 0) paletteActiveIdx = nodes.length - 1;
      if (paletteActiveIdx >= nodes.length) paletteActiveIdx = 0;
      nodes.forEach((node, idx) => {
        const selected = idx === paletteActiveIdx;
        node.classList.toggle("is-selected", selected);
        node.setAttribute("aria-selected", String(selected));
        if (selected && typeof node.scrollIntoView === "function") {
          node.scrollIntoView({ block: "nearest" });
        }
      });
    };

    const renderPaletteList = (queryText) => {
      if (!paletteList) return;
      paletteActiveIdx = 0;
      const q = String(queryText || "").trim().toLowerCase();
      const items = buildPaletteItems().filter((item) => {
        if (!q) return true;
        return item.title.toLowerCase().includes(q) || item.sub.toLowerCase().includes(q) || item.tag.toLowerCase().includes(q);
      });
      paletteList.innerHTML = "";
      if (items.length === 0) {
        const empty = document.createElement("p");
        empty.className = "analytics-empty";
        empty.textContent = "لا توجد نتائج مطابقة";
        paletteList.appendChild(empty);
        return;
      }
      items.forEach((item, idx) => {
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = "palette-item" + (idx === 0 ? " is-selected" : "");
        btn.setAttribute("role", "option");
        btn.setAttribute("aria-selected", String(idx === 0));

        const copy = document.createElement("span");
        copy.className = "palette-item-copy";
        const t = document.createElement("span");
        t.className = "palette-item-title";
        t.textContent = item.title;
        const s = document.createElement("span");
        s.className = "palette-item-sub";
        s.textContent = item.sub;
        copy.appendChild(t);
        copy.appendChild(s);

        const tag = document.createElement("span");
        tag.className = "palette-item-tag ltr-inline";
        tag.textContent = item.tag;

        btn.appendChild(copy);
        btn.appendChild(tag);
        btn.addEventListener("mouseenter", () => {
          paletteActiveIdx = idx;
          updatePaletteSelection();
        });
        btn.addEventListener("click", () => {
          modalCtrl.close(paletteModal, false);
          window.setTimeout(() => item.run(), 190);
        });
        paletteList.appendChild(btn);
      });
    };

    const openPaletteModal = (triggerEl) => {
      if (!paletteModal) return;
      if (paletteSearch) paletteSearch.value = "";
      renderPaletteList("");
      modalCtrl.open(paletteModal, paletteSearch || paletteClose, triggerEl || openPaletteBtn);
      audio.playClickConfirm();
    };

    if (openPaletteBtn) openPaletteBtn.addEventListener("click", () => openPaletteModal(openPaletteBtn));
    if (paletteClose) paletteClose.addEventListener("click", () => modalCtrl.close(paletteModal));
    if (paletteModal) {
      paletteModal.addEventListener("click", (e) => {
        if (e.target === paletteModal) modalCtrl.close(paletteModal);
      });
    }
    if (paletteSearch) {
      paletteSearch.addEventListener("input", () => renderPaletteList(paletteSearch.value));
      paletteSearch.addEventListener("keydown", (e) => {
        if (e.key === "ArrowDown") {
          e.preventDefault();
          paletteActiveIdx += 1;
          updatePaletteSelection();
        } else if (e.key === "ArrowUp") {
          e.preventDefault();
          paletteActiveIdx -= 1;
          updatePaletteSelection();
        } else if (e.key === "Enter") {
          const target = (paletteList && (paletteList.querySelector(".palette-item.is-selected") || paletteList.querySelector(".palette-item")));
          if (target) {
            e.preventDefault();
            target.click();
          }
        }
      });
    }

    // Global Escape, Alt-Shortcuts & Dual-Layout Secret Codes
    const keyTracker = global.BodEasterEggs
      ? global.BodEasterEggs.createKeyTracker(runEggObject)
      : null;

    document.addEventListener("keydown", (e) => {
      if (updatesIntro && updatesIntro.isOpen()) return;

      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        if (modalCtrl.getActive() === paletteModal) modalCtrl.close(paletteModal);
        else openPaletteModal(openPaletteBtn);
        return;
      }

      if (e.key === "Escape") {
        const active = modalCtrl.getActive();
        if (active === theaterModal) closeTheaterModal();
        else if (active === qrModal) modalCtrl.close(qrModal);
        else if (active === secretModal) modalCtrl.close(secretModal);
        else if (active === analyticsModal) modalCtrl.close(analyticsModal);
        else if (active === gameModal) closeGameModal();
        else if (active === ticketModal) modalCtrl.close(ticketModal);
        else if (active === paletteModal) modalCtrl.close(paletteModal);
        else if (document.body.classList.contains("is-cinema-mode")) setCinemaMode(false);
        return;
      }

      if (modalCtrl.getActive() === gameModal && busGame) {
        if (e.code === "Space" || e.key === "ArrowUp" || e.key.toLowerCase() === "w") {
          e.preventDefault();
          busGame.jump();
          return;
        }
        if (e.key === "ArrowDown" || e.key.toLowerCase() === "s") {
          e.preventDefault();
          busGame.setDuck(true);
          return;
        }
      }

      if (modalCtrl.getActive() || e.ctrlKey || e.metaKey) return;
      const tag = document.activeElement && document.activeElement.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA") return;

      const key = e.key.toLowerCase();
      if (e.altKey) {
        if (key === "l") {
          e.preventDefault();
          atmosphere.triggerLightning();
          mascot.speak("وميض برق المحطة", 2200);
        } else if (key === "m") {
          e.preventDefault();
          toggleStationAudio();
        } else if (key === "q") {
          e.preventDefault();
          openQRModal();
        } else if (key === "e") {
          e.preventDefault();
          openSecretPass(secretTicketBtn);
        } else if (key === "a") {
          e.preventDefault();
          openAnalyticsModal("youtube", openAnalyticsBtn);
        } else if (key === "g") {
          e.preventDefault();
          openGameModal(openGameBtn);
        } else if (key === "t") {
          e.preventDefault();
          openTicketModal(openTicketBtn);
        } else if (key === "f") {
          e.preventDefault();
          setCinemaMode(!document.body.classList.contains("is-cinema-mode"));
        }
        return;
      }

      if (keyTracker && keyTracker(e)) return;

      if (key === "1") {
        applyWeatherMode("rain", true);
      } else if (key === "2") {
        applyWeatherMode("storm", true);
      } else if (key === "3") {
        applyWeatherMode("calm", true);
      }
    });

    document.addEventListener("keyup", (e) => {
      if (modalCtrl.getActive() === gameModal && busGame) {
        if (e.key === "ArrowDown" || e.key.toLowerCase() === "s") {
          busGame.setDuck(false);
        }
      }
    });

    // First-Entry Update Intro Splash & Changelog Table
    const openUpdatesBtn = document.getElementById("open-updates-intro");
    if (global.BodUpdatesIntro && global.BOD_UPDATES) {
      updatesIntro = global.BodUpdatesIntro.createUpdatesIntroController({
        data: global.BOD_UPDATES,
        audio: audio,
        shellEl: shellEl,
        onToggleAmbient: () => {
          toggleStationAudio();
        },
        onDismiss: () => {
          mascot.playMove(
            "wave",
            "حيّاك الله في محطة بود! استكشف الإضافات والتحديثات الجديدة",
            "أهلًا",
            "amber",
            "مرحبًا",
            "happy",
            "sparks"
          );
        },
      });
      if (openUpdatesBtn) {
        openUpdatesBtn.addEventListener("click", () => {
          audio.playClickConfirm();
          updatesIntro.open(openUpdatesBtn);
        });
      }
      if (updatesIntro.shouldAutoOpen()) {
        updatesIntro.open();
      } else {
        document.body.classList.remove("is-intro-active");
      }
    } else {
      document.body.classList.remove("is-intro-active");
    }

    // URL Deep-Links (?weather=storm|rain|calm, ?egg=id, ?modal=qr|secrets|analytics|game|ticket|updates)
    try {
      const urlParams = new URLSearchParams(window.location.search);
      const qWeather = urlParams.get("weather");
      if (qWeather === "rain" || qWeather === "storm" || qWeather === "calm") {
        applyWeatherMode(qWeather, false);
      }
      const qEgg = urlParams.get("egg");
      if (qEgg) {
        const foundEgg = eggCatalog.find((e) => e.id === qEgg && e.action !== "custom");
        if (foundEgg) {
          window.setTimeout(() => runEggObject(foundEgg), 750);
        }
      }
      const qModal = urlParams.get("modal");
      if (qModal === "qr") {
        window.setTimeout(openQRModal, 300);
      } else if (qModal === "secrets") {
        window.setTimeout(() => openSecretPass(secretTicketBtn, "secrets"), 300);
      } else if (qModal === "analytics") {
        const qTab = urlParams.get("tab") === "kick" ? "kick" : "youtube";
        window.setTimeout(() => openAnalyticsModal(qTab, openAnalyticsBtn), 300);
      } else if (qModal === "game") {
        window.setTimeout(() => openGameModal(openGameBtn), 300);
      } else if (qModal === "ticket") {
        window.setTimeout(() => openTicketModal(openTicketBtn), 300);
      }
    } catch (_) {}

    // Top Scroll Progress Rail & Scroll-Reveal Choreography
    const scrollProgressFill = document.getElementById("scroll-progress-fill");
    if (scrollProgressFill) {
      let scrollRaf = null;
      const syncScrollRail = () => {
        scrollRaf = null;
        const doc = document.documentElement;
        const scrollTop = window.scrollY || doc.scrollTop || document.body.scrollTop || 0;
        const maxScroll = Math.max(0, doc.scrollHeight - window.innerHeight);
        const ratio = maxScroll > 0 ? Math.min(1, Math.max(0, scrollTop / maxScroll)) : 0;
        scrollProgressFill.style.transform = "scaleX(" + ratio.toFixed(4) + ")";
      };
      const queueScrollRail = () => {
        if (scrollRaf === null) {
          scrollRaf = window.requestAnimationFrame(syncScrollRail);
        }
      };
      syncScrollRail();
      window.addEventListener("scroll", queueScrollRail, { passive: true });
      window.addEventListener("resize", queueScrollRail, { passive: true });
    }

    const revealTargets = Array.from(
      document.querySelectorAll(".showcase-header, .card-hero-yt, .card-kick, .card-bento, .highlights-shelf, .station-footer")
    );
    if (
      revealTargets.length > 0 &&
      "IntersectionObserver" in window &&
      !window.matchMedia("(prefers-reduced-motion: reduce)").matches
    ) {
      document.documentElement.classList.add("has-reveal");
      revealTargets.forEach((el, idx) => {
        el.classList.add("reveal-item");
        el.style.setProperty("--reveal-delay", Math.min(idx * 55, 280) + "ms");
      });
      const revealObserver = new IntersectionObserver(
        (entries) => {
          entries.forEach((entry) => {
            if (entry.isIntersecting) {
              entry.target.classList.add("is-revealed");
              revealObserver.unobserve(entry.target);
            }
          });
        },
        { threshold: 0.01, rootMargin: "0px 0px -20px 0px" }
      );
      revealTargets.forEach((el) => revealObserver.observe(el));
    }

    // Register Service Worker on HTTP(S) / GitHub Pages for offline PWA support
    if ("serviceWorker" in navigator && window.location.protocol.startsWith("http")) {
      navigator.serviceWorker.register("./sw.js", { updateViaCache: "none" }).catch(function () {});
    }
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})(window);
