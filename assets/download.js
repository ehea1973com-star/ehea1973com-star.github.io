(function () {
  var currentApp = null;
  var currentView = null; // 'app' | 'list' | 'notfound'
  var cachedApps = null;
  var checksumsPromise = null;
  var renderToken = 0;

  function tr(key, fb) {
    try {
      if (window.YahyaI18n && typeof window.YahyaI18n.t === "function") {
        var v = window.YahyaI18n.t(key);
        if (v) return v;
      }
    } catch (e) {}
    return fb || "";
  }

  function langCode() {
    try { if (window.YahyaI18n && window.YahyaI18n.getLang) return window.YahyaI18n.getLang(); } catch (e) {}
    return (document.documentElement.lang || "ar").toLowerCase();
  }

  var CAT_KEYS = {
    tools: "filter.tools", islamic: "filter.islamic", security: "filter.security",
    games: "filter.games", diagnostics: "filter.diagnostics", system: "filter.system"
  };
  var CAT_FB = { tools:"أدوات", islamic:"أذكار", security:"حماية", games:"شحن ألعاب", diagnostics:"تشخيص", system:"نظامي" };

  function el(tag, className, text) {
    var element = document.createElement(tag);
    if (className) element.className = className;
    if (text !== undefined && text !== null) element.textContent = String(text);
    return element;
  }

  function formatFileSize(value) {
    var bytes = Number(value) || 0;
    if (bytes >= 1024 * 1024) return (bytes / (1024 * 1024)).toFixed(1) + " MB";
    return Math.max(1, Math.round(bytes / 1024)) + " KB";
  }

  function escapeRegExp(value) {
    return String(value).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  }

  function fileVersion(filename) {
    var match = /[-_]v?(\d+(?:\.\d+)*(?:-[A-Za-z0-9]+)?)\.apk$/i.exec(String(filename || ""));
    return match ? match[1] : "";
  }

  function fileBase(filename) {
    var name = String(filename || "");
    var version = fileVersion(name);
    if (!version) return name.replace(/\.apk$/i, "");
    return name.replace(new RegExp("[-_]v?" + escapeRegExp(version) + "\\.apk$", "i"), "");
  }

  function versionParts(version) {
    return String(version || "").replace(/^v/i, "").split(/[.\-]/).map(function (part) {
      return /^\d+$/.test(part) ? Number(part) : part.toLowerCase();
    });
  }

  function compareVersions(left, right) {
    var a = versionParts(left);
    var b = versionParts(right);
    var length = Math.max(a.length, b.length);
    for (var index = 0; index < length; index += 1) {
      var x = index < a.length ? a[index] : 0;
      var y = index < b.length ? b[index] : 0;
      if (typeof x === "number" && typeof y === "number") {
        if (x !== y) return x - y;
      } else {
        var xs = String(x);
        var ys = String(y);
        if (xs !== ys) return xs < ys ? -1 : 1;
      }
    }
    return 0;
  }

  function dedupeApps(apps) {
    var byKey = {};
    var result = [];
    (apps || []).forEach(function (app) {
      var key = app.package || app.id || app.name;
      if (!key) { result.push(app); return; }
      var existing = byKey[key];
      if (!existing) { byKey[key] = app; result.push(app); return; }
      if (compareVersions(app.version, existing.version) > 0) {
        app.id = existing.id || app.id;
        result[result.indexOf(existing)] = app;
        byKey[key] = app;
      }
    });
    return result;
  }

  function categoryLabel(category) {
    var key = CAT_KEYS[category];
    return key ? tr(key, CAT_FB[category] || category) : (CAT_FB[category] || tr("filter.tools","أدوات"));
  }

  function normalizeManifestApp(app) {
    return {
      id: app.package || app.name,
      package: app.package || "",
      name: app.name || "تطبيق",
      version: "v" + String(app.version || "1.0").replace(/^v/i, ""),
      size: formatFileSize(app.size),
      sizeBytes: Number(app.size) || 0,
      platform: "Android",
      languages: "AR/EN",
      category: app.category || "tools",
      icon: app.icon || "assets/icons/system.svg",
      iconClass: "icon-cyan",
      description: app.description || "",
      download: app.filename ? "apps/" + app.filename : "",
      filename: app.filename || "",
      screenshots: app.screenshots || [],
      featured: app.featured || "",
      sha256: app.sha256 || "",
      external: "",
      type: "APK",
      releases: [],
      updatedAt: app.updatedAt || ""
    };
  }

  function normalizeDataApp(app) {
    return {
      id: app.id || app.package || app.name,
      package: app.package || "",
      name: app.name || "تطبيق",
      version: "v" + String(app.version || "1.0").replace(/^v/i, ""),
      size: app.size || (app.sizeBytes ? formatFileSize(app.sizeBytes) : ""),
      sizeBytes: Number(app.sizeBytes) || 0,
      platform: app.platform || "Android",
      languages: app.languages || "AR/EN",
      category: app.category || "tools",
      icon: app.icon || "assets/icons/system.svg",
      iconClass: app.iconClass || "icon-cyan",
      description: app.description || "",
      download: app.download || (app.filename ? "apps/" + app.filename : ""),
      filename: app.filename || "",
      screenshots: Array.isArray(app.screenshots) ? app.screenshots : [],
      featured: app.featured || "",
      sha256: app.sha256 || "",
      external: app.external || "",
      activation: app.activation || null,
      type: app.type || "APK",
      releases: Array.isArray(app.releases) ? app.releases : [],
      updatedAt: app.updatedAt || ""
    };
  }

  function fetchJson(url, fallback) {
    var request;
    try { request = fetch(url, { cache: "no-store" }); } catch (error) { return Promise.resolve(fallback); }
    if (!request || typeof request.then !== "function") return Promise.resolve(fallback);
    return request.then(function (response) {
      if (!response.ok) return fallback;
      return response.json();
    }).catch(function () { return fallback; });
  }

  function loadApps() {
    var staticApps = (window.YAHYA_APP_CATALOG || []).slice();
    return Promise.all([
      fetchJson("data/apps.json", { apps: [] }),
      fetchJson("apps/manifest.json", { apps: [] })
    ]).then(function (results) {
      var dataApps = (results[0] && results[0].apps ? results[0].apps : []).map(normalizeDataApp);
      var manifestApps = (results[1] && results[1].apps ? results[1].apps : []).map(normalizeManifestApp);
      return dedupeApps(dataApps.concat(manifestApps, staticApps));
    });
  }

  function getAppKey() {
    var match = /[?&]app=([^&]+)/.exec(window.location.search || "");
    if (match) {
      try { return decodeURIComponent(match[1]); } catch (error) { return match[1]; }
    }
    if (window.URLSearchParams) {
      return new window.URLSearchParams(window.location.search).get("app") || "";
    }
    return "";
  }

  function getParam(name) {
    var match = new RegExp("[?&]" + name + "=([^&]+)").exec(window.location.search || "");
    if (match) {
      try { return decodeURIComponent(match[1]); } catch (error) { return match[1]; }
    }
    if (window.URLSearchParams) {
      return new window.URLSearchParams(window.location.search).get(name) || "";
    }
    return "";
  }

  function fileName(value) {
    return String(value || "").split("?")[0].split("#")[0].split("/").pop();
  }

  function findApp(apps, key) {
    if (!key) return null;
    var decoded = key;
    try { decoded = decodeURIComponent(key); } catch (error) {}
    for (var index = 0; index < apps.length; index += 1) {
      var app = apps[index];
      if (app.id === decoded || app.package === decoded || app.name === decoded) return app;
      if (app.filename && app.filename === decoded) return app;
      if (app.download && fileName(app.download) === decoded) return app;
    }
    return null;
  }

  function createIcon(app, large) {
    var icon = el("div", "app-icon " + (app.iconClass || "icon-cyan"));
    if (large) icon.classList.add("download-icon");
    if (app.icon) {
      var image = document.createElement("img");
      image.src = app.icon;
      image.alt = "";
      image.width = large ? 58 : 38;
      image.height = large ? 58 : 38;
      icon.appendChild(image);
    } else {
      icon.textContent = String(app.name || "?").charAt(0);
    }
    return icon;
  }

  function setDownloadLink(button, app) {
    var href = app.download || "#";
    button.href = href;
    if (/^https?:/i.test(href)) {
      button.target = "_blank";
      button.rel = "noopener noreferrer";
      button.removeAttribute("download");
    } else {
      button.removeAttribute("target");
      button.removeAttribute("rel");
      button.setAttribute("download", href.split("/").pop());
    }
  }

  var dlLightbox = document.getElementById("downloadLightbox");
  var dlStage = document.getElementById("downloadLightboxStage");
  var dlImage = document.getElementById("downloadLightboxImage");
  var dlZoomLabel = document.getElementById("downloadZoomLabel");
  var dlScale = 1;
  var dlBaseWidth = 0;

  function applyDownloadZoom(scale) {
    dlScale = Math.min(5, Math.max(0.5, scale || 1));
    if (dlBaseWidth && dlImage) dlImage.style.width = Math.round(dlBaseWidth * dlScale) + "px";
    if (dlImage) dlImage.style.height = "auto";
    if (dlZoomLabel) dlZoomLabel.textContent = Math.round(dlScale * 100) + "%";
  }

  function openDownloadShot(src, alt) {
    if (!dlLightbox || !dlImage) return;
    dlBaseWidth = 0;
    dlImage.style.width = "auto";
    dlImage.src = src;
    dlImage.alt = alt || "";
    dlLightbox.hidden = false;
    document.body.classList.add("download-lightbox-open");
    if (dlImage.complete && dlImage.naturalWidth) {
      dlBaseWidth = dlImage.naturalWidth;
      applyDownloadZoom(1);
    }
  }

  function closeDownloadShot() {
    if (!dlLightbox) return;
    dlLightbox.hidden = true;
    if (dlImage) dlImage.removeAttribute("src");
    document.body.classList.remove("download-lightbox-open");
  }

  if (dlImage) {
    dlImage.addEventListener("load", function () {
      if (!dlBaseWidth) {
        dlBaseWidth = dlImage.naturalWidth;
        applyDownloadZoom(1);
      }
    });
  }
  if (dlLightbox) {
    dlLightbox.addEventListener("click", function (event) {
      if (event.target === dlLightbox || event.target === dlStage) closeDownloadShot();
    });
    var dlClose = document.getElementById("downloadLightboxClose");
    var dlIn = document.getElementById("downloadZoomIn");
    var dlOut = document.getElementById("downloadZoomOut");
    var dlReset = document.getElementById("downloadZoomReset");
    if (dlClose) dlClose.addEventListener("click", closeDownloadShot);
    if (dlIn) dlIn.addEventListener("click", function () { applyDownloadZoom(dlScale + 0.25); });
    if (dlOut) dlOut.addEventListener("click", function () { applyDownloadZoom(dlScale - 0.25); });
    if (dlReset) dlReset.addEventListener("click", function () { applyDownloadZoom(1); });
    document.addEventListener("keydown", function (event) {
      if (dlLightbox.hidden) return;
      if (event.key === "Escape") closeDownloadShot();
      if (event.key === "+" || event.key === "=") applyDownloadZoom(dlScale + 0.25);
      if (event.key === "-") applyDownloadZoom(dlScale - 0.25);
      if (event.key === "0") applyDownloadZoom(1);
    });
  }
  if (dlStage) {
    dlStage.addEventListener("wheel", function (event) {
      if (!dlLightbox || dlLightbox.hidden) return;
      event.preventDefault();
      applyDownloadZoom(dlScale + (event.deltaY < 0 ? 0.25 : -0.25));
    }, { passive: false });
    dlStage.addEventListener("dblclick", function () {
      applyDownloadZoom(dlScale > 1 ? 1 : 2);
    });
  }

  function formatDuration(seconds) {
    seconds = Math.max(0, Math.round(seconds || 0));
    if (seconds < 60) return seconds + " ث";
    var minutes = Math.floor(seconds / 60);
    var rest = seconds % 60;
    return minutes + " د " + rest + " ث";
  }

  function startSiteDownload(app) {
    var box = document.getElementById("downloadProgress");
    var button = document.getElementById("downloadButton");
    if (!box || !app || !app.download) return;
    if (/^https?:/i.test(app.download)) {
      window.location.href = app.download;
      return;
    }
    box.hidden = false;
    box.innerHTML = "";
    var head = el("div", "download-progress-head");
    var title = el("span", "", "جارٍ تجهيز التحميل...");
    var percent = el("span", "", "0%");
    head.appendChild(title);
    head.appendChild(percent);
    var bar = el("div", "download-progress-bar");
    var fill = el("div", "download-progress-fill");
    bar.appendChild(fill);
    var stats = el("div", "download-progress-stats");
    var sizeText = el("b", "", "0 KB");
    var speedText = el("b", "", "—");
    var timeText = el("b", "", "0 ث");
    var etaText = el("b", "", "—");
    var sizeBox = el("div", "", "");
    sizeBox.appendChild(sizeText); sizeBox.appendChild(el("small", "", "الحجم المنزّل"));
    var speedBox = el("div", "", "");
    speedBox.appendChild(speedText); speedBox.appendChild(el("small", "", "السرعة"));
    var timeBox = el("div", "", "");
    timeBox.appendChild(timeText); timeBox.appendChild(el("small", "", "الوقت المنقضي"));
    var etaBox = el("div", "", "");
    etaBox.appendChild(etaText); etaBox.appendChild(el("small", "", "الوقت المتبقي"));
    stats.appendChild(sizeBox); stats.appendChild(speedBox); stats.appendChild(timeBox); stats.appendChild(etaBox);
    box.appendChild(head); box.appendChild(bar); box.appendChild(stats);

    var total = Number(app.sizeBytes) || 0;
    var received = 0;
    var started = Date.now();
    var lastPaint = 0;

    function paint(force) {
      var now = Date.now();
      if (!force && now - lastPaint < 120) return;
      lastPaint = now;
      var ratio = total ? Math.min(1, received / total) : 0;
      fill.style.width = (total ? Math.round(ratio * 100) : 0) + "%";
      percent.textContent = total ? Math.round(ratio * 100) + "%" : formatFileSize(received);
      sizeText.textContent = formatFileSize(received) + (total ? " / " + formatFileSize(total) : "");
      var elapsed = (now - started) / 1000;
      var speed = elapsed > 0 ? received / elapsed : 0;
      speedText.textContent = speed > 0 ? formatFileSize(speed) + "/ث" : "—";
      timeText.textContent = formatDuration(elapsed);
      etaText.textContent = total && speed > 0 ? formatDuration((total - received) / speed) : "—";
    }

    paint(true);
    if (button) {
      button.classList.add("download-green");
      button.textContent = "جارٍ التحميل...";
    }

    fetch(app.download, { cache: "no-store" }).then(function (response) {
      if (!response.ok) throw new Error("HTTP " + response.status);
      total = Number(response.headers.get("content-length")) || total;
      if (!response.body || !response.body.getReader) {
        return response.blob();
      }
      var reader = response.body.getReader();
      var chunks = [];
      function pump() {
        return reader.read().then(function (result) {
          if (result.done) {
            return new Blob(chunks, { type: response.headers.get("content-type") || "application/vnd.android.package-archive" });
          }
          chunks.push(result.value);
          received += result.value.length;
          paint(false);
          return pump();
        });
      }
      return pump();
    }).then(function (blob) {
      received = blob.size || received;
      paint(true);
      title.textContent = "اكتمل التحميل ✓";
      fill.style.width = "100%";
      percent.textContent = "100%";
      var url = URL.createObjectURL(blob);
      var link = document.createElement("a");
      link.href = url;
      link.download = app.filename || fileName(app.download) || "app.apk";
      document.body.appendChild(link);
      link.click();
      link.remove();
      setTimeout(function () { URL.revokeObjectURL(url); }, 60000);
      if (button) {
        button.textContent = "تحميل مرة أخرى";
        button.classList.add("download-green");
      }
      if (window.YahyaAnalytics) window.YahyaAnalytics.trackDownload(app.id);
    }).catch(function () {
      title.textContent = "تعذر التحميل داخل الموقع";
      box.appendChild(el("div", "download-progress-error", "سيتم فتح رابط التحميل المباشر بدلًا من ذلك."));
      if (button) button.textContent = "إعادة المحاولة";
      setTimeout(function () { window.location.href = app.download; }, 900);
    });
  }

  function currentRelease(app) {
    return {
      version: String(app.version || "1.0").replace(/^v/i, ""),
      date: app.updatedAt || "",
      size: app.size || "",
      filename: app.filename || fileName(app.download),
      url: app.download || "",
      sha256: app.sha256 || ""
    };
  }

  function collectReleases(app) {
    var releases = [];
    var seen = {};
    function add(release) {
      if (!release) return;
      var version = String(release.version || "").replace(/^v/i, "");
      var filename = release.filename || fileName(release.url);
      if (!version || !filename || seen[version]) return;
      seen[version] = true;
      releases.push({
        version: version,
        date: release.date || "",
        size: release.size || "",
        filename: filename,
        url: release.url || ("apps/" + filename),
        sha256: release.sha256 || ""
      });
    }
    (app.releases || []).forEach(add);
    add(currentRelease(app));
    return loadChecksumFiles().then(function (files) {
      var base = fileBase(currentRelease(app).filename);
      if (!base) return releases;
      files.forEach(function (filename) {
        var version = fileVersion(filename);
        if (!version || fileBase(filename) !== base || seen[version]) return;
        add({ version: version, filename: filename, url: "apps/" + filename });
      });
      releases.sort(function (a, b) { return compareVersions(b.version, a.version); });
      return releases;
    });
  }

  function renderOlderPage(app, container, token) {
    document.title = "النسخ القديمة - " + app.name + " | Yahya Tech";
    var head = el("div", "download-head");
    head.appendChild(createIcon(app, true));
    var copy = el("div", "download-copy");
    copy.appendChild(el("span", "eyebrow", "صفحة النسخ القديمة"));
    copy.appendChild(el("h1", "", app.name));
    copy.appendChild(el("p", "muted", "اختر الإصدار الذي تريد تحميله. النسخة الحالية هي v" + String(app.version || "1.0").replace(/^v/i, "") + "."));
    head.appendChild(copy);
    container.appendChild(head);

    var currentLink = el("a", "btn download-green", "تحميل النسخة الحالية");
    currentLink.href = "download.html?app=" + encodeURIComponent(app.id || app.package);
    container.appendChild(currentLink);
    container.appendChild(el("div", "download-older-list")).id = "olderReleasesList";
    var list = document.getElementById("olderReleasesList");
    list.appendChild(el("p", "muted", "جارٍ تحميل الإصدارات..."));
    collectReleases(app).then(function (releases) {
      if (token !== renderToken || !list) return;
      list.innerHTML = "";
      if (!releases.length) {
        list.appendChild(el("p", "muted", "لا توجد نسخ قديمة متاحة لهذا التطبيق."));
        return;
      }
      releases.forEach(function (release) {
        var item = el("div", "download-older-item");
        item.appendChild(el("h3", "", "v" + release.version + (release.version === String(app.version || "").replace(/^v/i, "") ? " — النسخة الحالية" : "")));
        item.appendChild(el("p", "muted", [release.date, release.size, release.sha256 ? "SHA-256 متوفر" : ""].filter(Boolean).join(" · ") || "بيانات الإصدار"));
        var actions = el("div", "release-actions");
        var pageLink = el("a", "btn btn-small download-green", "صفحة تحميل هذا الإصدار");
        pageLink.href = "download.html?app=" + encodeURIComponent(app.id || app.package) + "&file=" + encodeURIComponent(release.filename);
        var direct = el("a", "btn btn-ghost btn-small", "تحميل مباشر");
        direct.href = "apps/" + encodeURIComponent(release.filename);
        direct.setAttribute("download", release.filename);
        actions.appendChild(pageLink);
        actions.appendChild(direct);
        item.appendChild(actions);
        if (release.sha256) item.appendChild(el("code", "release-hash", "SHA-256: " + release.sha256));
        list.appendChild(item);
      });
    });
  }

  function loadChecksumFiles() {
    if (checksumsPromise) return checksumsPromise;
    var request;
    try { request = fetch("apps/SHA256SUMS.txt?t=" + Date.now(), { cache: "no-store" }); } catch (error) { return Promise.resolve([]); }
    if (!request || typeof request.then !== "function") return Promise.resolve([]);
    checksumsPromise = request.then(function (response) {
      return response.ok ? response.text() : "";
    }).catch(function () {
      return "";
    }).then(function (text) {
      var files = [];
      String(text || "").split(/\r?\n/).forEach(function (line) {
        var match = /^\s*[a-f0-9]{64}\s+(\S+\.apk)\s*$/i.exec(line);
        if (match) files.push(match[1].split("/").pop());
      });
      return files;
    });
    return checksumsPromise;
  }

  function renderOlderVersions(app, container, token) {
    var currentName = String((app && app.download) || "").split("?")[0].split("/").pop();
    var currentBase = fileBase(currentName);
    var currentVersion = fileVersion(currentName);
    if (!currentBase || !currentVersion) return;
    loadChecksumFiles().then(function (files) {
      if (token !== renderToken) return;
      var seen = {};
      var candidates = [];
      files.forEach(function (filename) {
        var version = fileVersion(filename);
        if (!version || fileBase(filename) !== currentBase) return;
        if (version === currentVersion || seen[version]) return;
        seen[version] = true;
        candidates.push({ filename: filename, version: version });
      });
      var checks = candidates.map(function (item) {
        return fetch("apps/" + encodeURIComponent(item.filename), { method: "HEAD", cache: "no-store" })
          .then(function (response) { return response.ok ? item : null; })
          .catch(function () { return null; });
      });
      return Promise.all(checks).then(function (results) {
        if (token !== renderToken) return;
        var older = results.filter(Boolean);
        older.sort(function (a, b) { return compareVersions(b.version, a.version); });
        if (!older.length) return;
        if (!container.isConnected && !document.body.contains(container)) return;
        var section = el("section", "download-gate older-versions");
        var title = el("h2", "older-versions-title", tr("download.olderVersions", "نسخ أقدم"));
        title.style.margin = "0 0 6px";
        title.style.fontSize = "16px";
        section.appendChild(title);
        var hint = el("p", "muted", tr("download.olderHint", "إصدارات أقدم متوفرة من نفس التطبيق — اضغط على الإصدار المطلوب للتنزيل."));
        hint.style.margin = "0 0 14px";
        hint.style.fontSize = "13px";
        section.appendChild(hint);
        var list = el("div", "older-versions-list");
        list.style.display = "grid";
        list.style.gap = "10px";
        older.forEach(function (item) {
          var link = document.createElement("a");
          link.className = "older-version-item";
          link.href = "download.html?app=" + encodeURIComponent(app.id || app.package) + "&file=" + encodeURIComponent(item.filename);
          link.style.display = "flex";
          link.style.flexWrap = "wrap";
          link.style.alignItems = "center";
          link.style.justifyContent = "space-between";
          link.style.gap = "8px";
          link.style.padding = "12px 14px";
          link.style.border = "1px solid var(--line)";
          link.style.borderRadius = "12px";
          link.style.color = "var(--text)";
          link.style.textDecoration = "none";
          link.appendChild(el("strong", "", tr("download.olderVersion", "إصدار أقدم") + ": v" + item.version));
          var filename = el("small", "", item.filename);
          filename.style.color = "var(--muted)";
          filename.style.wordBreak = "break-all";
          link.appendChild(filename);
          list.appendChild(link);
        });
        section.appendChild(list);
        container.appendChild(section);
        if (/[?&]older=1/.exec(window.location.search || "") && section.scrollIntoView) {
          section.scrollIntoView({ behavior: "smooth", block: "start" });
        }
      });
    });
  }

  function updateGate() {
    var gate = document.getElementById("downloadGate");
    var button = document.getElementById("downloadButton");
    if (!gate || !button || !currentApp) return;
    var user = window.YahyaAuth ? window.YahyaAuth.getUser() : null;
    gate.innerHTML = "";
    if (user) {
      var owner = window.YahyaAuth && window.YahyaAuth.isOwner && window.YahyaAuth.isOwner();
      gate.className = "download-gate ready";
      var readyText = tr("download.loggedInAs","أنت مسجل الدخول باسم") + " " + (user.name || user.email) + " " + (owner ? tr("download.ownerReady","— مالك الموقع. التحميل جاهز.") : tr("download.ready","التحميل جاهز."));
      gate.appendChild(el("p", "", readyText));
      button.hidden = false;
      button.classList.add("download-green");
      button.textContent = "تحميل " + (currentApp.type || "APK") + " مجانًا";
      setDownloadLink(button, currentApp);
      var logout = el("button", "btn btn-ghost btn-small", tr("download.logout","تسجيل الخروج"));
      logout.type = "button";
      logout.addEventListener("click", function () { if (window.YahyaAuth) window.YahyaAuth.logout(); });
      gate.appendChild(logout);
      return;
    }
    gate.className = "download-gate locked";
    gate.appendChild(el("p", "", tr("download.loginRequired","التسجيل مطلوب قبل تحميل التطبيقات. أنشئ حسابًا أو سجّل الدخول عبر Firebase للمتابعة.")));
    var login = el("button", "btn", tr("download.login","تسجيل الدخول"));
    login.type = "button";
    login.addEventListener("click", function () { if (window.YahyaAuth) window.YahyaAuth.open("login"); });
    gate.appendChild(login);
    var register = el("button", "btn btn-ghost", tr("download.register","إنشاء حساب"));
    register.type = "button";
    register.addEventListener("click", function () { if (window.YahyaAuth) window.YahyaAuth.open("register"); });
    gate.appendChild(register);
    button.hidden = true;
  }

  function renderApp(app) {
    renderToken += 1;
    var token = renderToken;
    currentApp = app;
    currentView = "app";
    if (window.YahyaAnalytics) window.YahyaAnalytics.trackAppView(app.id);
    var container = document.getElementById("downloadApp");
    if (!container) return;
    container.innerHTML = "";
    if (getParam("older") === "1") {
      renderOlderPage(app, container, token);
      return;
    }
    document.title = tr("action.download","تحميل") + " " + app.name + " | Yahya Tech";

    var head = el("div", "download-head");
    head.appendChild(createIcon(app, true));
    var copy = el("div", "download-copy");
    copy.appendChild(el("span", "eyebrow", categoryLabel(app.category)));
    copy.appendChild(el("h1", "", app.name));
    copy.appendChild(el("p", "muted", [app.version, app.size, app.platform].filter(Boolean).join(" · ")));
    head.appendChild(copy);
    container.appendChild(head);

    if (app.featured) {
      var featured = el("figure", "download-featured");
      var featuredImage = document.createElement("img");
      featuredImage.src = app.featured;
      featuredImage.alt = app.name;
      featuredImage.loading = "lazy";
      featuredImage.decoding = "async";
      featured.appendChild(featuredImage);
      container.appendChild(featured);
    }

    container.appendChild(el("p", "download-description", app.description || tr("download.noDesc","لا يوجد وصف لهذا التطبيق.")));

    var meta = el("div", "download-meta");
    if (app.platform) meta.appendChild(el("span", "", app.platform));
    if (app.size) meta.appendChild(el("span", "", app.size));
    if (app.languages) meta.appendChild(el("span", "", app.languages));
    if (app.type) meta.appendChild(el("span", "", app.type));
    if (app.activation) meta.appendChild(el("span", "", tr("download.activationRequired","يتطلب تفعيل") + " " + (Number(app.activation.price) || 25) + "$"));
    container.appendChild(meta);

    if (app.activation) {
      var activation = el("div", "download-activation");
      var price = Number(app.activation.price) || 25;
      activation.appendChild(el("strong", "", tr("download.activationTitle","تفعيل التطبيق") + " — " + price + "$"));
      activation.appendChild(el("p", "", app.activation.note || tr("download.activationNote","بعد التثبيت افتح التطبيق وانسخ كود الجهاز، ثم أرسله عبر واتساب لطلب كود التفعيل.")));
      var request = el("a", "btn", tr("download.activationRequest","طلب كود التفعيل عبر واتساب"));
      request.href = app.activation.whatsapp + "?text=" + encodeURIComponent(
        tr("download.activationRequest","طلب كود التفعيل") + " " + app.name + " — " + price + "$"
      );
      request.target = "_blank";
      request.rel = "noopener noreferrer";
      activation.appendChild(request);
      container.appendChild(activation);
    }

    if (app.screenshots && app.screenshots.length) {
      var screenshots = el("div", "download-screenshots");
      app.screenshots.forEach(function (source) {
        var figure = el("figure", "download-shot");
        figure.tabIndex = 0;
        figure.setAttribute("role", "button");
        figure.setAttribute("aria-label", "تكبير لقطة الشاشة");
        var image = document.createElement("img");
        image.src = source + (source.indexOf("?") === -1 ? "?v=1" : "");
        image.alt = tr("download.screenshotAlt","لقطة شاشة") + " - " + app.name;
        image.width = 720;
        image.height = 1648;
        image.loading = "lazy";
        image.decoding = "async";
        image.onerror = function () {
          image.alt = tr("download.screenshotFail","تعذّر عرض الصورة");
        };
        figure.appendChild(image);
        figure.addEventListener("click", function () { openDownloadShot(source, app.name); });
        figure.addEventListener("keydown", function (event) {
          if (event.key === "Enter" || event.key === " ") {
            event.preventDefault();
            openDownloadShot(source, app.name);
          }
        });
        screenshots.appendChild(figure);
      });
      container.appendChild(screenshots);
    }

    var gate = el("div", "download-gate");
    gate.id = "downloadGate";
    container.appendChild(gate);

    var actions = el("div", "download-actions");
    var download = el("a", "btn download-green", tr("action.download","تحميل") + " " + (app.type || tr("action.download","تحميل")));
    download.id = "downloadButton";
    download.hidden = true;
    download.addEventListener("click", function (event) {
      if (/^https?:/i.test(app.download || "")) {
        if (window.YahyaAnalytics) window.YahyaAnalytics.trackDownload(app.id);
        return;
      }
      event.preventDefault();
      startSiteDownload(app);
    });
    actions.appendChild(download);
    var back = el("a", "btn btn-ghost", tr("action.backHome","العودة إلى الصفحة الرئيسية"));
    back.href = "index.html";
    actions.appendChild(back);
    container.appendChild(actions);

    var progress = el("div", "download-progress");
    progress.id = "downloadProgress";
    progress.hidden = true;
    container.appendChild(progress);
    renderOlderVersions(app, container, token);

    var links = el("div", "download-links");
    if (app.external) {
      var external = el("a", "text-link", tr("download.detailsPage","صفحة التفاصيل"));
      external.href = app.external;
      external.target = "_blank";
      external.rel = "noopener noreferrer";
      links.appendChild(external);
    }
    var checksum = el("a", "text-link", tr("download.sha","التحقق من SHA-256"));
    checksum.href = "apps/SHA256SUMS.txt";
    checksum.target = "_blank";
    checksum.rel = "noopener noreferrer";
    links.appendChild(checksum);
    container.appendChild(links);

    updateGate();
  }

  function renderNotFound() {
    currentApp = null;
    currentView = "notfound";
    var container = document.getElementById("downloadApp");
    if (!container) return;
    container.innerHTML = "";
    container.appendChild(el("h1", "", tr("download.notFoundTitle","التطبيق غير موجود")));
    container.appendChild(el("p", "muted", tr("download.notFoundDesc","لم نعثر على التطبيق المطلوب. يمكنك العودة إلى مكتبة التطبيقات واختيار تطبيق آخر.")));
    var actions = el("div", "download-actions");
    var back = el("a", "btn", tr("action.backHome","العودة إلى الصفحة الرئيسية"));
    back.href = "index.html";
    actions.appendChild(back);
    var apps = el("a", "btn btn-ghost", tr("download.showAll","عرض كل التطبيقات"));
    apps.href = "index.html#apps";
    actions.appendChild(apps);
    container.appendChild(actions);
  }

  function renderAppList(apps) {
    currentApp = null;
    currentView = "list";
    cachedApps = apps || cachedApps || [];
    var container = document.getElementById("downloadApp");
    if (!container) return;
    container.innerHTML = "";
    container.appendChild(el("h1", "", tr("download.chooseTitle","اختر تطبيقًا للتحميل")));
    container.appendChild(el("p", "muted", tr("download.chooseDesc","كل تطبيق له صفحة تحميل مستقلة مع زر رجوع سهل إلى الصفحة الرئيسية.")));
    var list = el("div", "download-list");
    (cachedApps || []).forEach(function (app) {
      var link = document.createElement("a");
      link.href = "download.html?app=" + encodeURIComponent(app.id);
      link.appendChild(createIcon(app, false));
      var text = el("span", "", app.name);
      link.appendChild(text);
      var version = el("small", "", app.version + " · " + app.size);
      link.appendChild(version);
      list.appendChild(link);
    });
    container.appendChild(list);
    var actions = el("div", "download-actions");
    var back = el("a", "btn btn-ghost", tr("action.backHome","العودة إلى الصفحة الرئيسية"));
    back.href = "index.html";
    actions.appendChild(back);
    container.appendChild(actions);
  }

  function rerender() {
    if (currentView === "app" && currentApp) renderApp(currentApp);
    else if (currentView === "list") renderAppList(cachedApps || []);
    else if (currentView === "notfound") renderNotFound();
    else updateGate();
  }

  function init() {
    var year = document.getElementById("year");
    if (year) year.textContent = String(new Date().getFullYear());
    loadApps().then(function (apps) {
      cachedApps = apps;
      var key = getAppKey();
      if (!key) { renderAppList(apps); return; }
      var app = findApp(apps, key);
      if (!app) { renderNotFound(); return; }
      var fileParam = getParam("file");
      if (fileParam) {
        app = Object.assign({}, app);
        app.filename = fileParam;
        app.download = "apps/" + encodeURIComponent(fileParam);
        app.sizeBytes = 0;
        var matchedRelease = null;
        (app.releases || []).forEach(function (release) {
          if (release && (release.filename === fileParam || fileName(release.url) === fileParam)) matchedRelease = release;
        });
        if (matchedRelease) {
          app.version = "v" + String(matchedRelease.version || app.version || "1.0").replace(/^v/i, "");
          if (matchedRelease.size) app.size = matchedRelease.size;
          if (matchedRelease.sha256) app.sha256 = matchedRelease.sha256;
        } else {
          var selectedVersion = fileVersion(fileParam);
          if (selectedVersion) app.version = "v" + selectedVersion;
          app.size = "";
          app.sha256 = "";
        }
      }
      renderApp(app);
    });
    window.addEventListener("yahya-auth-change", updateGate);
    document.addEventListener("yahya:langchange", function () { rerender(); });
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
