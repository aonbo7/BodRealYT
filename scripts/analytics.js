/**
 * محرك تحليلات قنوات Bod Real (YouTube عبر GitHub Actions + Kick لحظيًا في المتصفح)
 */
(function (global) {
  function formatCompactNumber(num) {
    if (typeof num !== "number" || !Number.isFinite(num)) return "—";
    try {
      return new Intl.NumberFormat("en-US").format(num);
    } catch (_) {
      return String(num);
    }
  }

  function formatDurationArabic(ms) {
    if (typeof ms !== "number" || !Number.isFinite(ms) || ms <= 0) return "—";
    const totalMin = Math.round(ms / 60000);
    const hours = Math.floor(totalMin / 60);
    const mins = totalMin % 60;
    if (hours > 0 && mins > 0) return hours + "س " + mins + "د";
    if (hours > 0) return hours + " ساعة";
    return Math.max(1, mins) + " دقيقة";
  }

  function formatHoursMetric(ms) {
    if (typeof ms !== "number" || !Number.isFinite(ms) || ms <= 0) return "0 ساعة";
    const hours = ms / 3600000;
    if (hours >= 10) return Math.round(hours) + " ساعة";
    return hours.toFixed(1) + " ساعة";
  }

  function parseKickTimestamp(raw) {
    if (!raw) return "";
    const str = String(raw).trim();
    if (/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/.test(str)) {
      return str.replace(" ", "T") + "Z";
    }
    return str;
  }

  async function fetchJsonSafe(url, timeoutMs) {
    if (typeof fetch !== "function") return null;
    let timerId = null;
    let controller = null;
    try {
      const opts = { method: "GET", mode: "cors", credentials: "omit", cache: "no-store" };
      if (typeof AbortController !== "undefined") {
        controller = new AbortController();
        opts.signal = controller.signal;
        timerId = window.setTimeout(() => {
          try { controller.abort(); } catch (_) {}
        }, timeoutMs || 8000);
      }
      const res = await fetch(url, opts);
      if (!res || !res.ok) return null;
      return await res.json();
    } catch (_) {
      return null;
    } finally {
      if (timerId) window.clearTimeout(timerId);
    }
  }

  function createEl(tag, className, text) {
    const el = document.createElement(tag);
    if (className) el.className = className;
    if (text !== undefined && text !== null) el.textContent = String(text);
    return el;
  }

  function renderKpiGrid(container, items) {
    if (!container) return;
    container.innerHTML = "";
    items.forEach((item) => {
      const card = createEl("div", "analytics-kpi-card" + (item.accent ? " is-" + item.accent : ""));
      card.appendChild(createEl("span", "analytics-kpi-label", item.label));
      card.appendChild(createEl("strong", "analytics-kpi-value" + (item.ltr ? " ltr-inline" : ""), item.value));
      if (item.sub) {
        card.appendChild(createEl("span", "analytics-kpi-sub", item.sub));
      }
      container.appendChild(card);
    });
  }

  function createAnalyticsController(options) {
    const opts = options || {};
    const slug = (opts.kickSlug || "bodrealyt").trim().toLowerCase();
    const formatDate = opts.formatRelativeDate || function () { return ""; };
    const getKickLiveState = opts.getKickLiveState || function () { return null; };
    const onWatchYoutube = opts.onWatchYoutube || null;
    const onKickDataUpdate = opts.onKickDataUpdate || null;
    const kickProxyUrl = opts.kickProxyUrl || "";

    const tabYtBtn = opts.tabYtBtn;
    const tabKickBtn = opts.tabKickBtn;
    const ytPanel = opts.ytPanel;
    const kickPanel = opts.kickPanel;

    const ytKpiGrid = opts.ytKpiGrid;
    const ytBarsEl = opts.ytBarsEl;
    const ytMetaNote = opts.ytMetaNote;

    const kickStatusBanner = opts.kickStatusBanner;
    const kickStatusText = opts.kickStatusText;
    const kickSourcePill = opts.kickSourcePill;
    const kickKpiGrid = opts.kickKpiGrid;
    const kickBarsEl = opts.kickBarsEl;
    const kickClipsNote = opts.kickClipsNote;
    const kickRefreshBtn = opts.kickRefreshBtn;

    let activeTab = "youtube";
    let isLoadingKick = false;
    let kickLiveAnalytics = null;
    let lastKickFetchAt = 0;

    function setTab(nextTab) {
      activeTab = nextTab === "kick" ? "kick" : "youtube";
      if (tabYtBtn) {
        const active = activeTab === "youtube";
        tabYtBtn.classList.toggle("is-active", active);
        tabYtBtn.setAttribute("aria-selected", String(active));
      }
      if (tabKickBtn) {
        const active = activeTab === "kick";
        tabKickBtn.classList.toggle("is-active", active);
        tabKickBtn.setAttribute("aria-selected", String(active));
      }
      if (ytPanel) ytPanel.hidden = activeTab !== "youtube";
      if (kickPanel) kickPanel.hidden = activeTab !== "kick";
    }

    function renderYouTube() {
      const statsRoot = global.BOD_CHANNEL_STATS || {};
      const yt = statsRoot.youtube || {};
      const latest = global.BOD_LATEST_VIDEO || {};
      const videos = Array.isArray(yt.videos) && yt.videos.length > 0
        ? yt.videos
        : (Array.isArray(latest.recent) ? latest.recent : []);

      const viewNums = videos.map((v) => v.views).filter((n) => typeof n === "number" && Number.isFinite(n));
      const totalRecentViews = viewNums.reduce((sum, n) => sum + n, 0);
      const avgViews = viewNums.length > 0 ? Math.round(totalRecentViews / viewNums.length) : null;
      const bestVideo = videos.reduce((best, cur) => {
        if (!cur || typeof cur.views !== "number") return best;
        if (!best || cur.views > best.views) return cur;
        return best;
      }, null);

      renderKpiGrid(ytKpiGrid, [
        {
          label: "المشتركون",
          value: yt.subscribers != null ? formatCompactNumber(yt.subscribers) : "—",
          sub: yt.handle || "@BodRealYT",
          ltr: true,
          accent: "yt",
        },
        {
          label: "إجمالي المشاهدات",
          value: yt.totalViews != null ? formatCompactNumber(yt.totalViews) : "—",
          sub: yt.joinedDate ? ("منذ " + yt.joinedDate) : "القناة الرسمية",
          ltr: true,
        },
        {
          label: "عدد الفيديوهات",
          value: yt.videoCount != null ? formatCompactNumber(yt.videoCount) : formatCompactNumber(videos.length),
          sub: videos.length > 0 ? (videos.length + " مقاطع محللة") : "يوتيوب",
          ltr: true,
        },
        {
          label: "متوسط المشاهدات",
          value: avgViews != null ? formatCompactNumber(avgViews) : "—",
          sub: bestVideo ? ("الأعلى: " + formatCompactNumber(bestVideo.views)) : "آخر المقاطع",
          ltr: true,
          accent: "amber",
        },
      ]);

      if (ytBarsEl) {
        ytBarsEl.innerHTML = "";
        if (videos.length === 0) {
          ytBarsEl.appendChild(createEl("p", "analytics-empty", "لا توجد بيانات مقاطع متاحة حاليًا."));
        } else {
          const maxViews = Math.max(1, ...videos.map((v) => (typeof v.views === "number" ? v.views : 0)));
          videos.slice(0, 6).forEach((vid) => {
            const row = createEl("div", "analytics-bar-row" + (bestVideo && bestVideo.videoId === vid.videoId ? " is-top" : ""));
            const head = createEl("div", "analytics-bar-head");
            const mainWrap = createEl("div", "analytics-row-main");
            if (vid.videoId || vid.thumbnail) {
              const thumb = document.createElement("img");
              thumb.className = "analytics-row-thumb";
              thumb.alt = "";
              thumb.loading = "lazy";
              thumb.src = vid.thumbnail || ("https://i.ytimg.com/vi/" + encodeURIComponent(vid.videoId) + "/mqdefault.jpg");
              thumb.onerror = function () {
                thumb.onerror = null;
                if (vid.videoId) {
                  thumb.src = "https://i.ytimg.com/vi/" + encodeURIComponent(vid.videoId) + "/mqdefault.jpg";
                }
              };
              mainWrap.appendChild(thumb);
            }
            const titleBtn = createEl("button", "analytics-row-title", vid.title || "مقطع يوتيوب");
            titleBtn.type = "button";
            titleBtn.title = "تشغيل المقطع داخل المحطة";
            titleBtn.addEventListener("click", () => {
              if (typeof onWatchYoutube === "function") onWatchYoutube(vid);
            });
            mainWrap.appendChild(titleBtn);

            const metaRight = createEl("div", "analytics-row-metrics");
            if (typeof vid.likes === "number" && vid.likes > 0) {
              metaRight.appendChild(createEl("span", "analytics-chip", formatCompactNumber(vid.likes) + " إعجاب"));
            }
            metaRight.appendChild(
              createEl("span", "analytics-metric-strong", (vid.views != null ? formatCompactNumber(vid.views) : "—") + " مشاهدة")
            );
            head.appendChild(mainWrap);
            head.appendChild(metaRight);

            const track = createEl("div", "analytics-bar-track");
            const fill = createEl("div", "analytics-bar-fill is-yt");
            const pct = typeof vid.views === "number" ? Math.max(8, Math.round((vid.views / maxViews) * 100)) : 12;
            fill.style.width = "0%";
            window.requestAnimationFrame(() => {
              fill.style.width = pct + "%";
            });
            track.appendChild(fill);

            const sub = createEl("div", "analytics-bar-sub");
            sub.appendChild(createEl("span", "", formatDate(vid.publishedAt) || "يوتيوب"));
            if (bestVideo && bestVideo.videoId === vid.videoId) {
              sub.appendChild(createEl("span", "analytics-best-tag", "الأعلى مشاهدة"));
            }

            row.appendChild(head);
            row.appendChild(track);
            row.appendChild(sub);
            ytBarsEl.appendChild(row);
          });
        }
      }

      if (ytMetaNote) {
        const synced = statsRoot.updatedAt ? formatDate(statsRoot.updatedAt) : "";
        const sourceLabel = yt.source === "youtube-api-v3" ? "YouTube Data API v3" : "مزامنة تلقائية عبر GitHub Actions";
        ytMetaNote.textContent = synced ? (sourceLabel + " • آخر تحديث " + synced) : sourceLabel;
      }
    }

    function renderKick() {
      const statsRoot = global.BOD_CHANNEL_STATS || {};
      const snapKick = statsRoot.kick || {};
      const liveState = getKickLiveState();
      const data = kickLiveAnalytics || {};

      const isLive = Boolean(liveState && liveState.isLive);
      const viewers = isLive && liveState.viewers ? liveState.viewers : 0;
      const followers = data.followersCount != null
        ? data.followersCount
        : (liveState && liveState.followersCount != null ? liveState.followersCount : snapKick.followersCount);

      const vods = Array.isArray(data.recentVods) ? data.recentVods : (Array.isArray(snapKick.recentVods) ? snapKick.recentVods : []);
      const totalDurationMs = vods.reduce((sum, v) => sum + (Number(v.durationMs) || 0), 0);
      const avgDurationMs = vods.length > 0 ? Math.round(totalDurationMs / vods.length) : 0;
      const totalVodViews = vods.reduce((sum, v) => sum + (Number(v.views) || 0), 0);
      const avgVodViews = vods.length > 0 ? Math.round(totalVodViews / vods.length) : null;
      const clipsCount = data.clipsCount != null ? data.clipsCount : (snapKick.clipsCount != null ? snapKick.clipsCount : 0);

      if (kickStatusBanner) {
        kickStatusBanner.classList.toggle("is-live", isLive);
      }
      if (kickStatusText) {
        kickStatusText.textContent = isLive
          ? ("بث مباشر الآن" + (viewers > 0 ? (" • " + formatCompactNumber(viewers) + " مشاهد") : ""))
          : "أوفلاين حاليًا • آخر البثوث السابقة بالأسفل";
      }
      if (kickSourcePill) {
        if (isLoadingKick) {
          kickSourcePill.textContent = "جاري التحديث...";
        } else if (data.source === "api") {
          kickSourcePill.textContent = "مباشر من Kick API";
        } else {
          kickSourcePill.textContent = "نسخة محفوظة";
        }
      }

      renderKpiGrid(kickKpiGrid, [
        {
          label: "المتابعون",
          value: followers != null ? formatCompactNumber(followers) : "—",
          sub: "kick.com/" + slug,
          ltr: true,
          accent: "kick",
        },
        {
          label: "حالة البث",
          value: isLive ? "مباشر الآن" : "أوفلاين",
          sub: isLive && viewers > 0 ? (formatCompactNumber(viewers) + " مشاهد الآن") : "في انتظار البث القادم",
          accent: isLive ? "kick" : null,
        },
        {
          label: "ساعات البث المسجلة",
          value: formatHoursMetric(totalDurationMs),
          sub: vods.length > 0 ? ("متوسط الجلسة: " + formatDurationArabic(avgDurationMs)) : "لا توجد بثوث محفوظة",
        },
        {
          label: "متوسط مشاهدات البث",
          value: avgVodViews != null ? formatCompactNumber(avgVodViews) : "—",
          sub: "الإجمالي: " + formatCompactNumber(totalVodViews) + " • كليبات: " + formatCompactNumber(clipsCount),
          ltr: true,
          accent: "amber",
        },
      ]);

      if (kickBarsEl) {
        kickBarsEl.innerHTML = "";
        if (vods.length === 0) {
          kickBarsEl.appendChild(createEl("p", "analytics-empty", "لا توجد بثوث سابقة (VODs) متاحة حاليًا."));
        } else {
          const maxViews = Math.max(1, ...vods.map((v) => Number(v.views) || 0));
          const topVod = vods.reduce((best, cur) => (!best || (cur.views || 0) > (best.views || 0) ? cur : best), null);
          vods.slice(0, 6).forEach((vod) => {
            const row = createEl("div", "analytics-bar-row" + (topVod && topVod.id === vod.id ? " is-top" : ""));
            const head = createEl("div", "analytics-bar-head");
            head.appendChild(createEl("span", "analytics-row-title-static", vod.title || "بث مباشر على Kick"));

            const metaRight = createEl("div", "analytics-row-metrics");
            if (vod.durationMs > 0) {
              metaRight.appendChild(createEl("span", "analytics-chip", formatDurationArabic(vod.durationMs)));
            }
            metaRight.appendChild(
              createEl("span", "analytics-metric-strong", formatCompactNumber(Number(vod.views) || 0) + " مشاهدة")
            );
            head.appendChild(metaRight);

            const track = createEl("div", "analytics-bar-track");
            const fill = createEl("div", "analytics-bar-fill is-kick");
            const pct = Math.max(8, Math.round(((Number(vod.views) || 0) / maxViews) * 100));
            fill.style.width = "0%";
            window.requestAnimationFrame(() => {
              fill.style.width = pct + "%";
            });
            track.appendChild(fill);

            const sub = createEl("div", "analytics-bar-sub");
            const rel = formatDate(parseKickTimestamp(vod.createdAt));
            sub.appendChild(createEl("span", "", (vod.category ? vod.category + " • " : "") + (rel || "Kick VOD")));
            if (topVod && topVod.id === vod.id) {
              sub.appendChild(createEl("span", "analytics-best-tag", "أعلى بث مشاهدة"));
            }

            row.appendChild(head);
            row.appendChild(track);
            row.appendChild(sub);
            kickBarsEl.appendChild(row);
          });
        }
      }

      if (kickClipsNote) {
        kickClipsNote.textContent = clipsCount > 0
          ? ("عدد الكليبات المنشورة في القناة: " + formatCompactNumber(clipsCount) + " كليب")
          : "لا توجد كليبات منشورة على Kick حاليًا.";
      }
    }

    async function refreshKickLive(force) {
      if (isLoadingKick) return;
      if (!force && lastKickFetchAt > 0 && Date.now() - lastKickFetchAt < 30000) {
        renderKick();
        return;
      }
      isLoadingKick = true;
      if (kickRefreshBtn) kickRefreshBtn.disabled = true;
      renderKick();

      try {
        lastKickFetchAt = Date.now();
        const next = { source: "snapshot" };
        if (kickProxyUrl) {
          const proxyData = await fetchJsonSafe(kickProxyUrl, 8000);
          if (proxyData && proxyData.ok) {
            if (proxyData.followersCount != null) next.followersCount = Number(proxyData.followersCount);
            if (Array.isArray(proxyData.recentVods)) next.recentVods = proxyData.recentVods;
            next.source = "api";
          }
        }
        const base = "https://kick.com/api/v2/channels/" + encodeURIComponent(slug);
        if (next.source !== "api") {
          const [channelData, videosData, clipsData] = await Promise.all([
            fetchJsonSafe(base, 8000),
            fetchJsonSafe(base + "/videos", 8000),
            fetchJsonSafe(base + "/clips", 8000),
          ]);

          if (channelData && channelData.followers_count != null) {
            next.followersCount = Number(channelData.followers_count);
            next.source = "api";
          }
          if (Array.isArray(videosData)) {
            next.recentVods = videosData.slice(0, 6).map((v) => ({
              id: v.id,
              title: v.session_title || "بث مباشر على Kick",
              createdAt: v.created_at || "",
              durationMs: Number(v.duration) || 0,
              views: Number(v.views) || 0,
              category: (v.categories && v.categories[0] && v.categories[0].name) || "",
            }));
            next.source = "api";
          }
          if (clipsData && Array.isArray(clipsData.clips)) {
            next.clipsCount = clipsData.clips.length;
            next.clips = clipsData.clips.slice(0, 6).map((c) => ({
              id: c.id,
              title: c.title || "لقطة من البث",
              url: c.clip_url || (c.id ? ("https://kick.com/" + slug + "?clip=" + encodeURIComponent(c.id)) : ("https://kick.com/" + slug)),
              views: Number(c.views) || Number(c.view_count) || 0,
              duration: Number(c.duration) || 0,
              thumbnail: c.thumbnail_url || "",
              createdAt: c.created_at || "",
            }));
            next.source = "api";
          }
        }
        if (next.source === "api") {
          kickLiveAnalytics = next;
          if (typeof onKickDataUpdate === "function") {
            onKickDataUpdate(next);
          }
        }
      } finally {
        isLoadingKick = false;
        if (kickRefreshBtn) kickRefreshBtn.disabled = false;
        renderKick();
      }
    }

    function renderAll() {
      renderYouTube();
      renderKick();
    }

    if (tabYtBtn) tabYtBtn.addEventListener("click", () => setTab("youtube"));
    if (tabKickBtn) tabKickBtn.addEventListener("click", () => setTab("kick"));
    if (kickRefreshBtn) kickRefreshBtn.addEventListener("click", () => refreshKickLive(true));

    return {
      setTab: setTab,
      renderAll: renderAll,
      refreshKickLive: refreshKickLive,
      getKickData: function () { return kickLiveAnalytics; },
    };
  }

  global.BodAnalytics = {
    createAnalyticsController: createAnalyticsController,
  };
})(window);
