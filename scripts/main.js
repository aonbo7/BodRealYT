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

  function formatRelativeArabicDate(isoDate) {
    if (!isoDate) return "";
    const parsed = new Date(isoDate);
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
      brandEl.textContent = "BOD REAL // " + route.title.toUpperCase();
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
                ? ("LIVE • " + formatCompactNumber(state.viewers))
                : "LIVE ON KICK";
            } else {
              liveStatusText.textContent = "STANDBY • KICK";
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
      badge.className = "stream-viewer-badge ltr-inline";
      badge.textContent = String(opts.viewerCount) + " LIVE";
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
          '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" aria-hidden="true"><path d="M17 17 7 7M7 16V7h9" /></svg>'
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
          '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" aria-hidden="true"><circle cx="12" cy="12" r="9" /><line x1="9" y1="9" x2="15" y2="15" /></svg>'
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
        quickLink.title = "Kick — بث مباشر الآن! ادخل البث";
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
      text: isLive ? "بث مباشر الآن!" : (profile.streamStatusText || "في انتظار البث القادم"),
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
      document.title = "🔴 مباشر الآن على Kick | " + (profile ? profile.name : "Bod Real");
    } else {
      renderStatusPill({
        isLive: manualLive,
        isKickLive: false,
        href: profile ? profile.streamUrl : "https://kick.com/bodrealyt",
        text: manualLive ? "بث مباشر الآن!" : ((profile && profile.streamStatusText) || "في انتظار البث القادم"),
        viewerCount: 0,
      });
      document.title = DEFAULT_DOC_TITLE;
    }

    const card = document.getElementById("kick-route-card");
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

    const viewerText = state.viewers > 0 ? (formatCompactNumber(state.viewers) + " مشاهد") : "LIVE";
    if (viewersPill) {
      if (isKickLive) {
        viewersPill.textContent = state.viewers > 0 ? ("👁 " + viewerText) : "مباشر الآن";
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
        statusTag.textContent = "LIVE الآن";
      } else {
        statusTag.textContent = "أوفلاين حاليًا";
      }
    }

    if (liveChip) {
      liveChip.hidden = !isAvailable;
      liveChip.style.borderColor = isAvailable ? "rgba(83, 252, 24, 0.65)" : "";
      liveChip.style.color = isAvailable ? "var(--accent-kick)" : "";
      liveChip.style.background = isAvailable ? "var(--accent-kick-soft)" : "";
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
  }

  function activateDiscordRoute(discord) {
    const discordContainer = document.getElementById("discord-route-card");
    const trigger = document.getElementById("discord-soon-btn");
    const notice = document.getElementById("discord-soon-notice");
    if (!discordContainer || !trigger || !discord.url) return;

    if (notice) notice.hidden = true;

    const link = document.createElement("a");
    link.className = "soon-trigger";
    link.href = discord.url;
    link.target = "_blank";
    link.rel = "noopener noreferrer";
    link.innerHTML = trigger.innerHTML;

    const badge = link.querySelector(".soon-badge");
    if (badge) {
      badge.innerHTML =
        '<span>دخول السيرفر</span><svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2.2" aria-hidden="true"><path d="M17 17 7 7M7 16V7h9"/></svg>';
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
      const ytCard = document.getElementById("yt-route-card");
      const ytImg = document.getElementById("yt-feature-img");
      const ytStatus = document.getElementById("yt-status-tag");
      const ytViewsPill = document.getElementById("yt-views-pill");
      const ytDatePill = document.getElementById("yt-date-pill");
      const ytShortChip = document.getElementById("yt-short-chip");
      const ytPlayOverlay = document.getElementById("yt-play-overlay");
      const ytTitle = document.getElementById("yt-route-title");
      const ytDesc = ytCard ? ytCard.querySelector("[data-route-subtitle]") : null;
      const ytCtaLabel = ytCard ? ytCard.querySelector("[data-route-cta]") : null;

      if (ytCard) ytCard.classList.add("has-latest-video");
      if (ytVisualLink && latest.url) ytVisualLink.setAttribute("href", latest.url);
      if (ytPrimaryCta && latest.url) ytPrimaryCta.setAttribute("href", latest.url);
      if (ytChannelLink) ytChannelLink.hidden = false;
      if (ytPlayOverlay) ytPlayOverlay.hidden = false;

      if (ytImg && latest.thumbnail) {
        ytImg.onerror = function () {
          ytImg.onerror = null;
          ytImg.setAttribute(
            "src",
            "https://i.ytimg.com/vi/" + encodeURIComponent(latest.videoId) + "/mqdefault.jpg"
          );
        };
        ytImg.setAttribute("src", latest.thumbnail);
        ytImg.setAttribute("alt", latest.title);
      }
      if (ytStatus) {
        ytStatus.textContent = "أحدث فيديو الآن";
        ytStatus.classList.add("is-latest");
      }
      if (ytViewsPill && typeof latest.views === "number" && latest.views > 0) {
        ytViewsPill.textContent = "👁 " + formatCompactNumber(latest.views) + " مشاهدة";
        ytViewsPill.hidden = false;
      }
      const relDate = formatRelativeArabicDate(latest.publishedAt);
      if (ytDatePill && relDate) {
        ytDatePill.textContent = relDate;
        ytDatePill.hidden = false;
      }
      if (ytShortChip && latest.isShort) {
        ytShortChip.hidden = false;
      }
      if (ytTitle) {
        ytTitle.textContent = latest.title;
        ytTitle.classList.remove("ltr-inline");
        ytTitle.classList.add("route-title--video");
      }
      if (ytDesc) ytDesc.textContent = "أحدث مقطع من قناة BOD YT (" + (profile.handle || "@BodRealYT") + ")";
      if (ytCtaLabel) ytCtaLabel.textContent = "مشاهدة المقطع";
    }

    if (routes.discord && routes.discord.status === "active" && routes.discord.url) {
      activateDiscordRoute(routes.discord);
    } else if (routes.discord) {
      setText("discord-notice-title", routes.discord.noticeTitle);
      setText("discord-notice-detail", routes.discord.noticeDetail);
    }
  }

  function bindSpecularCards() {
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
    if (reducedMotion.matches) return;

    document.querySelectorAll(".specular-card").forEach((card) => {
      card.addEventListener("pointermove", (e) => {
        if (e.pointerType === "touch") return;
        const rect = card.getBoundingClientRect();
        if (!rect.width || !rect.height) return;
        const x = e.clientX - rect.left;
        const y = e.clientY - rect.top;
        const nx = x / rect.width - 0.5;
        const ny = y / rect.height - 0.5;

        card.style.setProperty("--mx", x.toFixed(1) + "px");
        card.style.setProperty("--my", y.toFixed(1) + "px");
        card.style.setProperty("--rx", (-ny * 4.2).toFixed(2) + "deg");
        card.style.setProperty("--ry", (nx * 4.2).toFixed(2) + "deg");
      });

      card.addEventListener("pointerleave", () => {
        card.style.setProperty("--rx", "0deg");
        card.style.setProperty("--ry", "0deg");
      });
    });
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

    const stingerEl = document.querySelector(".stinger-wipe");
    if (stingerEl) {
      window.setTimeout(() => {
        stingerEl.style.display = "none";
      }, 900);
    }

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

    const sessionFlags = { qrOpened: false, soundUsed: false, handleCopied: false };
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

    const achQueue = [];
    let achToastBusy = false;
    const drainAchievementQueue = () => {
      if (achToastBusy || achQueue.length === 0 || !achToastEl) return;
      achToastBusy = true;
      const ach = achQueue.shift();
      if (achToastIcon) achToastIcon.textContent = ach.icon;
      if (achToastKicker) achToastKicker.textContent = "ACHIEVEMENT UNLOCKED • +" + ach.pts + " PTS";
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
              mascot.celebrate("vip", "مبروووك!! فتحت نظام الإنجازات بعد 5 أسرار! 🏆⚡");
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
          ? "الإنجازات 🏆 (" + unlockedIds.length + "/" + achievements.list.length + ")"
          : "الإنجازات 🔒 (" + Math.min(discoveredEggs.length, achievements.threshold) + "/" + achievements.threshold + ")";
      }
      if (tabBtnSecrets) {
        tabBtnSecrets.textContent = "الأسرار (" + discoveredEggs.length + "/" + eggCatalog.length + ")";
      }

      if (!isOpen) {
        if (achLockedCard) achLockedCard.hidden = false;
        if (achUnlockedView) achUnlockedView.hidden = true;
        if (achLockedDesc) {
          achLockedDesc.innerHTML =
            "اكتشف أول <strong>" + achievements.threshold + " أسرار</strong> في المحطة لفتح نظام الإنجازات والرتب! (" +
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
        achScoreLabel.textContent = achievements.getScore() + " / " + achievements.getMaxScore() + " PTS";
      }
      if (!achGrid) return;
      achGrid.innerHTML = "";
      achievements.list.forEach((ach) => {
        const hasIt = unlockedIds.includes(ach.id);
        const card = document.createElement("div");
        card.className = "ach-card" + (hasIt ? " is-unlocked" : "");

        const icon = document.createElement("span");
        icon.className = "ach-card-icon";
        icon.textContent = ach.icon;

        const body = document.createElement("div");
        body.className = "ach-card-body";

        const head = document.createElement("div");
        head.className = "ach-card-head";

        const title = document.createElement("span");
        title.className = "ach-card-title";
        title.textContent = hasIt ? ach.title : "🔒 إنجاز مقفل";

        const pts = document.createElement("span");
        pts.className = "ach-card-pts ltr-inline";
        pts.textContent = "+" + ach.pts;

        const desc = document.createElement("span");
        desc.className = "ach-card-desc";
        desc.textContent = ach.desc;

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
      if (secretLinesStat && mascot) {
        secretLinesStat.textContent = "LINES: " + mascot.getHeardCount() + "/" + mascot.getPoolSize();
      }
      if (secretClicksStat && mascot) {
        secretClicksStat.textContent = "BOD TAPS: " + mascot.getTotalClicks();
      }
      if (secretAllBanner) {
        secretAllBanner.hidden = eggCatalog.length === 0 || discoveredEggs.length < eggCatalog.length;
        if (!secretAllBanner.hidden) {
          secretAllBanner.textContent =
            "👑 أسطورة! اكتشفت كل أسرار محطة بود بالكامل (" + eggCatalog.length + "/" + eggCatalog.length + ")!";
        }
      }
      if (secretGrid) {
        secretGrid.innerHTML = "";
        eggCatalog.forEach((egg) => {
          const unlocked = discoveredEggs.includes(egg.id);
          const card = document.createElement("div");
          card.className = "secret-item" + (unlocked ? " is-unlocked" : "");

          const title = document.createElement("span");
          title.className = "secret-item-title";
          title.textContent = unlocked ? egg.title : "🔒 سرّ مقفل";

          const desc = document.createElement("span");
          desc.className = "secret-item-desc";
          desc.textContent = unlocked ? "تم اكتشافه ✓" : egg.clue;

          card.appendChild(title);
          card.appendChild(desc);
          secretGrid.appendChild(card);
        });
      }
      renderAchievementsPanel();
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
      });
      renderAchievementsPanel();
    };

    const unlockEasterEgg = (eggId) => {
      if (!eggId || discoveredEggs.includes(eggId)) {
        evaluateAchievements();
        renderSecretPass();
        return false;
      }
      discoveredEggs.push(eggId);
      safeSetStorage(STORAGE_EGGS_KEY, JSON.stringify(discoveredEggs));
      evaluateAchievements();
      renderSecretPass();
      const info = eggCatalog.find((e) => e.id === eggId);
      if (info) {
        showToast(
          toastEl,
          "🔓 اكتشفت سر: " + info.title + " (" + discoveredEggs.length + "/" + eggCatalog.length + ")"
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
      if (stationCodeEl) stationCodeEl.textContent = config.profile.stationCode || "BOD // HUB";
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
        showToast(toastEl, "البث على Kick أوفلاين حاليًا ⏳");
        mascot.speak("البث الحين أوفلاين… أول ما يشتغل البث المباشر يتفعّل زر الدخول! 🟢", 2600);
      };
      kickQuickLink.addEventListener("click", notifyKickOffline);
      kickQuickLink.addEventListener("keydown", (e) => {
        if ((e.key === "Enter" || e.key === " ") && kickQuickLink.getAttribute("aria-disabled") === "true") {
          notifyKickOffline(e);
        }
      });
    }

    if (global.BodKick) {
      let announcedLiveToast = false;
      kickMonitorRef = global.BodKick.createKickMonitor({
        slug: "bodrealyt",
        channelUrl: (config.routes.kick && config.routes.kick.url) || "https://kick.com/bodrealyt",
        pollIntervalMs: 60000,
        onUpdate: function (state, justWentLive) {
          applyKickLiveStatus(state, config.profile, config.routes.kick);
          if (analyticsCtrl) analyticsCtrl.renderAll();
          if (mascot && typeof mascot.setKickLiveState === "function") {
            mascot.setKickLiveState(state, justWentLive);
          }
          if (justWentLive && !announcedLiveToast) {
            announcedLiveToast = true;
            showToast(toastEl, "🟢 بث مباشر الآن على Kick! حياك الشات");
          }
        },
      });
      kickMonitorRef.start();
    }

    if (speechNextBtn) {
      speechNextBtn.addEventListener("click", () => {
        mascot.sayNextLine();
      });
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
      window.addEventListener(window.PointerEvent ? "pointermove" : "mousemove", (e) => {
        if (e.pointerType === "touch") return;
        document.documentElement.style.setProperty("--spot-x", e.clientX.toFixed(0) + "px");
        document.documentElement.style.setProperty("--spot-y", e.clientY.toFixed(0) + "px");
        const triggerEl = document.getElementById("bod-trigger");
        if (!triggerEl) return;
        const rect = triggerEl.getBoundingClientRect();
        if (!rect.width) return;
        const cx = rect.left + rect.width / 2;
        const cy = rect.top + rect.height / 2;
        const nx = (e.clientX - cx) / (window.innerWidth * 0.6);
        const ny = (e.clientY - cy) / (window.innerHeight * 0.6);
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
      mascot.celebrate("bus", "أوووه! باص منتصف الليل (BOD // 404) مرّ من المحطة! 🚌💨");
      const isNew = unlockEasterEgg("bus");
      if (!isNew) showToast(toastEl, "🚌 وصل باص منتصف الليل BOD // 404!");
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
        if (!isNew) showToast(toastEl, egg.title + " ✓");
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
        if (!isNew) showToast(toastEl, egg.title + " ✓");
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
      mascot.speak("هنا سجل الأسرار الـ " + eggCatalog.length + " والإنجازات! شف تقدمك 👀🎫", 2400);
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
          showToast(toastEl, "ما تعرف هذا السر — جرّب: ufo, snow, matrix, moon, هلا");
          return;
        }
        if (matched.action === "custom") {
          showToast(toastEl, "هذا السر يتفعل بالتفاعل المباشر: " + matched.clue);
          return;
        }
        secretCommandInput.value = "";
        modalCtrl.close(secretModal);
        window.setTimeout(() => runEggObject(matched), 190);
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

    const hintBtn = document.getElementById("mascot-hint-btn");
    let clueIndex = 0;
    if (hintBtn) {
      hintBtn.addEventListener("click", () => {
        const locked = eggCatalog.filter((e) => !discoveredEggs.includes(e.id));
        const pool = locked.length > 0 ? locked : eggCatalog;
        if (pool.length === 0) return;
        const pick = pool[clueIndex % pool.length];
        clueIndex += 1;
        audio.playSparkPop();
        mascot.spawnFloatBadge("💡", "cyan");
        mascot.speak("تلميح سري: " + pick.clue + " (أو اضغط الرصيف 👇)", 3400);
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
          mascot.spawnFloatBadge("✦", "amber");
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
        mascot.playMove("peek", "الساعة الحين " + (clockEl ? clockEl.textContent : "") + " بتوقيت جهازك — الوقت يمر بسرعة هنا ⌚", "⌚", "cyan", null, "happy");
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
        mascot.spawnFloatBadge("😉", "amber");
        mascot.speak("أنت تشيّك على البروفايل ها؟ JUST FOR FUN ✦", 2200);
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
          mascot.speak("عاصفة الستريم اشتغلت ⚡ أجواء انترو BOD!", 2400);
        } else if (actual === "calm") {
          mascot.speak("صفّينا الجو — غسق هادئ حول المحطة.", 2000);
        } else {
          mascot.speak("أجواء مطر الليل الهادئ في المحطة 🌧", 2000);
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
        mascot.speak("وميض انترو BOD! ⚡ JUST FOR FUN", 2200);
      });
    }

    const toggleStationAudio = () => {
      if (!audio.isSupported()) return;
      const next = audio.setEnabled(!audio.isEnabled());
      if (soundBtn) {
        soundBtn.setAttribute("aria-pressed", String(next));
        const label = soundBtn.querySelector(".hud-btn-label");
        if (label) label.textContent = next ? "صوت: شغال" : "الصوت";
      }
      if (soundVolWrap) soundVolWrap.hidden = !next;
      if (next) {
        sessionFlags.soundUsed = true;
        evaluateAchievements();
        audio.playClickConfirm();
        mascot.speak("شغّلنا صوت الأجواء في المحطة 🌧", 2200);
      } else {
        mascot.speak("كتمنا صوت الأجواء.", 1800);
      }
    };

    if (soundBtn) {
      if (!audio.isSupported()) {
        soundBtn.hidden = true;
      } else {
        soundBtn.addEventListener("click", toggleStationAudio);
      }
    }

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
          showToast(toastEl, "تم نسخ " + handle + " ✓");
          if (copyCount >= 3) {
            mascot.playMove("nod", "خلاص حفظنا الاسم بالكليب بورد 😂 كفو عليك!", "📋 x3", "amber");
            unlockEasterEgg("secret_handle");
          } else {
            mascot.speak("نسخت لك المعرّف الرسمي " + handle + "!", 2000);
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
            mascot.speak("يعطيك العافية على مشاركة الصفحة!", 2200);
            return;
          } catch (err) {
            if (err && err.name === "AbortError") return;
          }
        }
        try {
          await copyText(shareUrl);
          audio.playClickConfirm();
          shareBtn.classList.add("is-copied");
          showToast(toastEl, "تم نسخ رابط الصفحة للمشاركة ✓");
          mascot.speak("تم نسخ الرابط! أرسله لأخوياك.", 2200);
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
    const qrUrlEl = document.getElementById("qr-url-preview");
    const qrCopyBtn = document.getElementById("qr-copy-btn");
    const qrDownloadBtn = document.getElementById("qr-download-btn");
    const qrTargetTabs = document.getElementById("qr-target-tabs");
    const qrTransparentToggle = document.getElementById("qr-transparent-toggle");
    const qrCopyObsQrBtn = document.getElementById("qr-copy-obs-qr");
    const qrCopyObsLiveBtn = document.getElementById("qr-copy-obs-live");
    const stationFallbackUrl = config.profile.stationUrl || "https://aonbo7.github.io/BodRealYT/";
    let activeQrTarget = "page";

    const getQRTargetInfo = (targetKey) => {
      if (targetKey === "page") {
        return {
          url: getCleanStationUrl(stationFallbackUrl),
          subtitle: (config.profile.handle || "@BodRealYT") + " // JUST FOR FUN",
          footer: "امسح الباركود لفتح محطة الروابط",
        };
      }
      const route = config.routes[targetKey];
      if (route && route.url) {
        return {
          url: route.url,
          subtitle: route.title + " // " + (route.handle || "@BodRealYT"),
          footer: "امسح لفتح " + route.title,
        };
      }
      return getQRTargetInfo("page");
    };

    const renderActiveQR = () => {
      if (!qrCanvas) return;
      const info = getQRTargetInfo(activeQrTarget);
      global.BodQR.renderQRToCanvas(qrCanvas, info.url, { size: 220 });
      if (qrUrlEl) qrUrlEl.textContent = info.url;
      if (qrTargetTabs) {
        qrTargetTabs.querySelectorAll("[data-qr-target]").forEach((btn) => {
          const isMatch = btn.getAttribute("data-qr-target") === activeQrTarget;
          btn.classList.toggle("is-active", isMatch);
          btn.setAttribute("aria-selected", String(isMatch));
        });
      }
    };

    if (qrCopyObsQrBtn) {
      qrCopyObsQrBtn.addEventListener("click", async () => {
        const base = getCleanStationUrl(stationFallbackUrl);
        const sep = base.includes("?") ? "&" : "?";
        const obsUrl = base + sep + "obs=qr" + (activeQrTarget !== "page" ? "&target=" + encodeURIComponent(activeQrTarget) : "");
        try {
          await copyText(obsUrl);
          audio.playClickConfirm();
          showToast(toastEl, "تم نسخ رابط OBS QR ✓");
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
          showToast(toastEl, "تم نسخ رابط ودجت OBS المباشر ✓");
        } catch (_) {
          showToast(toastEl, "تعذر النسخ التلقائي");
        }
      });
    }

    const openQRModal = () => {
      if (!qrModal || !qrCanvas) return;
      sessionFlags.qrOpened = true;
      evaluateAchievements();
      renderActiveQR();
      modalCtrl.open(qrModal, qrClose, qrBtn);
      audio.playClickConfirm();
      mascot.speak("استوديو الـ QR جاهز! اختر المنصة وحمّل البطاقة لـ OBS.", 2600);
    };

    if (qrBtn) qrBtn.addEventListener("click", openQRModal);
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
          showToast(toastEl, "تم نسخ الرابط ✓");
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
        showToast(toastEl, "تم تحميل بطاقة الـ QR للبث ✓");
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
          selectTheaterVideo(latestVideo);
          modalCtrl.open(theaterModal, theaterClose, trigger);
          audio.playClickConfirm();
          mascot.speak("استمتع بالمشاهدة داخل شاشة المحطة! 🎬", 2400);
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
    const ytAnalyticsBtn = document.getElementById("yt-analytics-btn");
    const kickAnalyticsBtn = document.getElementById("kick-analytics-btn");

    if (global.BodAnalytics && analyticsModal) {
      analyticsCtrl = global.BodAnalytics.createAnalyticsController({
        kickSlug: "bodrealyt",
        formatRelativeDate: formatRelativeArabicDate,
        getKickLiveState: function () {
          return kickMonitorRef ? kickMonitorRef.getState() : null;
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
          ? "هنا تحليلات بثوث Kick المباشرة والـ VODs! 📊🟢"
          : "هنا تحليلات قناة BOD YT وأداء المقاطع! 📊🔴",
        2400
      );
    };

    if (openAnalyticsBtn) {
      openAnalyticsBtn.addEventListener("click", () => openAnalyticsModal("youtube", openAnalyticsBtn));
    }
    if (ytAnalyticsBtn) {
      ytAnalyticsBtn.addEventListener("click", () => openAnalyticsModal("youtube", ytAnalyticsBtn));
    }
    if (kickAnalyticsBtn) {
      kickAnalyticsBtn.addEventListener("click", () => openAnalyticsModal("kick", kickAnalyticsBtn));
    }
    if (analyticsClose) {
      analyticsClose.addEventListener("click", () => modalCtrl.close(analyticsModal));
    }
    if (analyticsModal) {
      analyticsModal.addEventListener("click", (e) => {
        if (e.target === analyticsModal) modalCtrl.close(analyticsModal);
      });
    }

    // Global Escape, Alt-Shortcuts & Dual-Layout Secret Codes
    const keyTracker = global.BodEasterEggs
      ? global.BodEasterEggs.createKeyTracker(runEggObject)
      : null;

    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape") {
        const active = modalCtrl.getActive();
        if (active === theaterModal) closeTheaterModal();
        else if (active === qrModal) modalCtrl.close(qrModal);
        else if (active === secretModal) modalCtrl.close(secretModal);
        else if (active === analyticsModal) modalCtrl.close(analyticsModal);
        return;
      }
      if (modalCtrl.getActive() || e.ctrlKey || e.metaKey) return;
      const tag = document.activeElement && document.activeElement.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA") return;

      const key = e.key.toLowerCase();
      if (e.altKey) {
        if (key === "l") {
          e.preventDefault();
          atmosphere.triggerLightning();
          mascot.speak("وميض انترو BOD! ⚡ JUST FOR FUN", 2200);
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

    // URL Deep-Links (?weather=storm|rain|calm, ?egg=id, ?modal=qr|secrets)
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
      }
    } catch (_) {}

    // Register Service Worker on HTTP(S) / GitHub Pages for offline PWA support
    if ("serviceWorker" in navigator && window.location.protocol.startsWith("http")) {
      navigator.serviceWorker.register("./sw.js").catch(function () {});
    }
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})(window);
