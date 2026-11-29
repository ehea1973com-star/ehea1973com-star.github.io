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
      platform: "Android",
      languages: "AR/EN",
      category: app.category || "tools",
      icon: app.icon || "assets/icons/system.svg",
      iconClass: "icon-cyan",
      description: app.description || "",
      download: "apps/" + app.filename,
      screenshots: app.screenshots || [],
      sha256: app.sha256 || "",
      external: "",
      type: "APK"
    };
  }

  function loadApps() {
    var staticApps = (window.YAHYA_APP_CATALOG || []).slice();
    var request;
    try { request = fetch("apps/manifest.json", { cache: "no-store" }); } catch (error) { return Promise.resolve(staticApps); }
    if (!request || typeof request.then !== "function") return Promise.resolve(staticApps);
    return request.then(function (response) {
      if (!response.ok) return { apps: [] };
      return response.json();
    }).catch(function () { return { apps: [] }; }).then(function (manifest) {
      var dynamicApps = (manifest.apps || []).map(normalizeManifestApp);
      return dedupeApps(staticApps.concat(dynamicApps));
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

  function findApp(apps, key) {
    if (!key) return null;
    var decoded = key;
    try { decoded = decodeURIComponent(key); } catch (error) {}
    for (var index = 0; index < apps.length; index += 1) {
      var app = apps[index];
      if (app.id === decoded || app.package === decoded || app.name === decoded) return app;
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
          link.href = "apps/" + encodeURIComponent(item.filename);
          link.setAttribute("download", item.filename);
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
    document.title = tr("action.download","تحميل") + " " + app.name + " | Yahya Tech";

    var head = el("div", "download-head");
    head.appendChild(createIcon(app, true));
    var copy = el("div", "download-copy");
    copy.appendChild(el("span", "eyebrow", categoryLabel(app.category)));
    copy.appendChild(el("h1", "", app.name));
    copy.appendChild(el("p", "muted", [app.version, app.size, app.platform].filter(Boolean).join(" · ")));
    head.appendChild(copy);
    container.appendChild(head);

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
        screenshots.appendChild(image);
      });
      container.appendChild(screenshots);
    }

    var gate = el("div", "download-gate");
    gate.id = "downloadGate";
    container.appendChild(gate);

    var actions = el("div", "download-actions");
    var download = el("a", "btn", tr("action.download","تحميل") + " " + (app.type || tr("action.download","تحميل")));
    download.id = "downloadButton";
    download.hidden = true;
    download.addEventListener("click", function () {
      if (window.YahyaAnalytics) window.YahyaAnalytics.trackDownload(app.id);
    });
    actions.appendChild(download);
    var back = el("a", "btn btn-ghost", tr("action.backHome","العودة إلى الصفحة الرئيسية"));
    back.href = "index.html";
    actions.appendChild(back);
    container.appendChild(actions);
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
