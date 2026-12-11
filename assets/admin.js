(function () {
  var OWNER = "ehea1973com-star";
  var REPO = "ehea1973com-star.github.io";
  var BRANCH = "main";
  var API = "https://api.github.com/repos/" + OWNER + "/" + REPO + "/contents/";
  var TOKEN_KEY = "yahya_site_upload_token";
  var MAX_SIZE = 100 * 1024 * 1024;
  var MAX_SCREENSHOTS = 5;
  var MAX_SCREENSHOT_SIZE = 1024 * 1024;
  var CATEGORY_NAMES = {
    tools: "أدوات",
    islamic: "أذكار",
    security: "حماية",
    games: "شحن ألعاب",
    diagnostics: "تشخيص",
    system: "نظامي"
  };

  function checksumFilename(line) {
    var match = /\s(\S+\.apk)\s*$/i.exec(String(line || ""));
    return match ? match[1] : "";
  }

  function checksumVersion(line) {
    var match = /[-_]v?(\d+(?:\.\d+)*(?:-[A-Za-z0-9]+)?)\.apk$/i.exec(checksumFilename(line));
    return match ? match[1] : "";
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

  function checksumCompare(left, right) {
    var nameA = checksumFilename(left);
    var nameB = checksumFilename(right);
    var versionA = checksumVersion(left);
    var versionB = checksumVersion(right);
    var baseA = versionA ? nameA.replace(new RegExp("[-_]v?" + versionA.replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + "\\.apk$", "i"), "") : nameA;
    var baseB = versionB ? nameB.replace(new RegExp("[-_]v?" + versionB.replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + "\\.apk$", "i"), "") : nameB;
    var byBase = String(baseA).localeCompare(String(baseB), "ar");
    if (byBase) return byBase;
    return compareVersions(versionB, versionA);
  }

  function tr(key, fb) {
    try { if (window.YahyaI18n && typeof window.YahyaI18n.t === "function") { var v = window.YahyaI18n.t(key); if (v) return v; } } catch (e) {}
    return fb || "";
  }

  var form = document.getElementById("uploadForm");
  var tokenInput = document.getElementById("token");
  var toggleToken = document.getElementById("toggleToken");
  var saveToken = document.getElementById("saveToken");
  var clearToken = document.getElementById("clearToken");
  var uploadButton = document.getElementById("uploadButton");
  var statusBox = document.getElementById("status");
  var categoryInput = document.getElementById("category");
  var screenshotInput = document.getElementById("screenshotFiles");
  var featuredInput = document.getElementById("featuredFile");
  var replacePackageInput = document.getElementById("replacePackage");
  var adminGate = document.getElementById("adminGate");
  var adminContent = document.getElementById("adminContent");
  var adminLogin = document.getElementById("adminLogin");
  var adminLogout = document.getElementById("adminLogout");
  var adminGateMessage = document.getElementById("adminGateMessage");
  var contentForm = document.getElementById("contentForm");
  var contentPageSelect = document.getElementById("contentPage");
  var contentBrandInput = document.getElementById("contentBrand");
  var contentTitleInput = document.getElementById("contentTitle");
  var contentLeadInput = document.getElementById("contentLead");
  var colorTextInput = document.getElementById("colorText");
  var colorHeadingInput = document.getElementById("colorHeading");
  var colorMutedInput = document.getElementById("colorMuted");
  var colorAccentInput = document.getElementById("colorAccent");
  var colorBackgroundInput = document.getElementById("colorBackground");
  var contentSaveBtn = document.getElementById("contentSaveBtn");
  var contentReloadBtn = document.getElementById("contentReloadBtn");
  var contentStatus = document.getElementById("contentStatus");
  var profilePhotoInput = document.getElementById("profilePhoto");
  var profilePlacementSelect = document.getElementById("profilePlacement");
  var profileSizeInput = document.getElementById("profileSize");
  var profileShapeSelect = document.getElementById("profileShape");
  var profileLinkInput = document.getElementById("profileLink");
  var profileRemoveInput = document.getElementById("profileRemove");
  var profilePreview = document.getElementById("profilePreview");
  var contentData = null;

  function setContentStatus(message, type) {
    if (!contentStatus) return;
    contentStatus.textContent = message || "";
    contentStatus.className = "admin-status" + (type ? " " + type : "");
    contentStatus.hidden = !message;
  }

  function normalizeContent(data) {
    var normalized = data && typeof data === "object" ? data : {};
    if (!normalized.global || typeof normalized.global !== "object") normalized.global = {};
    if (!normalized.global.colors || typeof normalized.global.colors !== "object") normalized.global.colors = {};
    if (!normalized.pages || typeof normalized.pages !== "object") normalized.pages = {};
    return normalized;
  }

  function fillContentForm() {
    if (!contentData) return;
    var global = contentData.global || {};
    var colors = global.colors || {};
    if (contentBrandInput) contentBrandInput.value = global.brand || "";
    if (colorTextInput) colorTextInput.value = colors.text || "#eef4ff";
    if (colorHeadingInput) colorHeadingInput.value = colors.heading || "#eef4ff";
    if (colorMutedInput) colorMutedInput.value = colors.muted || "#9aa9c2";
    if (colorAccentInput) colorAccentInput.value = colors.accent || "#22d3ee";
    if (colorBackgroundInput) colorBackgroundInput.value = colors.background || "#050914";

    var profile = global.profile || {};
    if (profilePlacementSelect) profilePlacementSelect.value = profile.placement || "hero";
    if (profileSizeInput) profileSizeInput.value = profile.size || 120;
    if (profileShapeSelect) profileShapeSelect.value = profile.shape || "circle";
    if (profileLinkInput) profileLinkInput.value = profile.link || "";
    if (profileRemoveInput) profileRemoveInput.checked = false;
    if (profilePhotoInput) profilePhotoInput.value = "";
    if (profilePreview) profilePreview.src = profile.image || "assets/logo.svg";

    fillContentPageFields();
  }

  function fillContentPageFields() {
    if (!contentData || !contentPageSelect) return;
    var key = contentPageSelect.value || "index";
    var page = (contentData.pages && contentData.pages[key]) || {};
    if (contentTitleInput) contentTitleInput.value = page.title || "";
    if (contentLeadInput) contentLeadInput.value = page.lead || "";
  }

  function loadContentData() {
    if (!contentForm) return;
    fetch("data/site-content.json?t=" + Date.now(), { cache: "no-store" })
      .then(function (response) { return response.ok ? response.json() : null; })
      .then(function (data) {
        contentData = normalizeContent(data);
        fillContentForm();
        setContentStatus("تم تحميل النصوص الحالية. عدّلها ثم اضغط حفظ.", "ok");
      })
      .catch(function (err) {
        contentData = normalizeContent(null);
        fillContentForm();
        setContentStatus("تعذر تحميل ملف النصوص: " + (err && err.message ? err.message : String(err)), "error");
      });
  }

  async function saveContentData() {
    if (!contentData) contentData = normalizeContent(null);
    var token = persistToken(tokenInput ? tokenInput.value : "");
    if (!token) return setContentStatus("أدخل GitHub Token أولًا (في حقل التوكن بالأعلى) بصلاحية Contents: Read and write.", "error");

    var key = contentPageSelect ? (contentPageSelect.value || "index") : "index";
    contentData.global = contentData.global || {};
    contentData.global.brand = contentBrandInput ? String(contentBrandInput.value || "").trim() : "";
    contentData.global.colors = {
      text: colorTextInput ? colorTextInput.value : "#eef4ff",
      heading: colorHeadingInput ? colorHeadingInput.value : "#eef4ff",
      muted: colorMutedInput ? colorMutedInput.value : "#9aa9c2",
      accent: colorAccentInput ? colorAccentInput.value : "#22d3ee",
      background: colorBackgroundInput ? colorBackgroundInput.value : ""
    };
    contentData.pages = contentData.pages || {};
    contentData.pages[key] = {
      title: contentTitleInput ? String(contentTitleInput.value || "") : "",
      lead: contentLeadInput ? String(contentLeadInput.value || "") : ""
    };

    if (contentSaveBtn) { contentSaveBtn.disabled = true; contentSaveBtn.textContent = "جارٍ الحفظ..."; }
    try {
      var currentProfile = (contentData.global && contentData.global.profile) ? contentData.global.profile : {};
      var profileImage = profileRemoveInput && profileRemoveInput.checked ? "" : (currentProfile.image || "");
      var profileFile = profilePhotoInput && profilePhotoInput.files ? profilePhotoInput.files[0] : null;
      if (profileFile) {
        var profileExt = fileExtension(profileFile, "");
        if (!/^(png|jpe?g|webp|svg)$/.test(profileExt)) throw new Error("الصورة الشخصية يجب أن تكون PNG أو JPG أو WEBP أو SVG.");
        setContentStatus("جارٍ تجهيز الصورة الشخصية (512×512)...", "");
        var preparedProfile = await prepareIcon(profileFile);
        profileImage = "assets/uploads/profile-" + Date.now() + "." + (preparedProfile.ext || "png");
        setContentStatus("جارٍ رفع الصورة الشخصية...", "");
        await putFile(profileImage, preparedProfile.base64, "Update owner profile photo", null, token);
      }
      contentData.global.profile = {
        image: profileImage,
        placement: profilePlacementSelect ? profilePlacementSelect.value : "hero",
        size: profileSizeInput ? Number(profileSizeInput.value) || 120 : 120,
        shape: profileShapeSelect ? profileShapeSelect.value : "circle",
        link: profileLinkInput ? String(profileLinkInput.value || "").trim() : ""
      };

      setContentStatus("جارٍ قراءة الملف من GitHub...", "");
      var file = await getFile("data/site-content.json", token);
      var sha = file ? file.sha : null;
      var text = JSON.stringify(contentData, null, 2) + "\n";
      setContentStatus("جارٍ حفظ النصوص والألوان...", "");
      await putFile("data/site-content.json", encodeText(text), "Update site content and font colors", sha, token);
      setContentStatus("تم حفظ التعديلات ونشرها. قد تحتاج دقيقة أو دقيقتين لظهورها بعد تحديث GitHub Pages.", "ok");
    } catch (err) {
      setContentStatus("فشل الحفظ: " + (err && err.message ? err.message : String(err)), "error");
    } finally {
      if (contentSaveBtn) { contentSaveBtn.disabled = false; contentSaveBtn.textContent = "حفظ ونشر التعديلات"; }
    }
  }

  if (contentPageSelect) contentPageSelect.addEventListener("change", fillContentPageFields);
  if (contentSaveBtn) contentSaveBtn.addEventListener("click", function () { saveContentData(); });
  if (contentReloadBtn) contentReloadBtn.addEventListener("click", loadContentData);
  if (profilePhotoInput) profilePhotoInput.addEventListener("change", function () {
    var file = profilePhotoInput.files && profilePhotoInput.files[0];
    if (file && profilePreview) {
      try { profilePreview.src = URL.createObjectURL(file); } catch (e) {}
    }
  });
  loadContentData();

  function showAdminGate(message, showLogout) {
    if (adminGate) adminGate.hidden = false;
    if (adminContent) adminContent.hidden = true;
    if (adminGateMessage) {
      adminGateMessage.textContent = message || "";
      adminGateMessage.hidden = !message;
    }
    if (adminLogout) adminLogout.hidden = !showLogout;
  }

  function showAdminContent() {
    if (adminGate) adminGate.hidden = true;
    if (adminContent) adminContent.hidden = false;
  }

  function checkAdminAccess() {
    var auth = window.YahyaAuth;
    var user = auth && auth.getUser ? auth.getUser() : null;
    if (!user) {
      showAdminGate("", false);
      return;
    }
    if (!auth.isOwner()) {
      showAdminGate("هذا الحساب ليس مالك الموقع. سجّل الخروج ثم ادخل بحساب المالك.", true);
      return;
    }
    showAdminContent();
  }

  if (adminLogin) {
    adminLogin.addEventListener("click", function () {
      if (window.YahyaAuth) window.YahyaAuth.open("login");
    });
  }

  if (adminLogout) {
    adminLogout.addEventListener("click", function () {
      if (window.YahyaAuth) window.YahyaAuth.logout();
    });
  }

  window.addEventListener("yahya-auth-change", checkAdminAccess);
  checkAdminAccess();

  if (!form || !tokenInput || !statusBox) return;

  var savedToken = window.localStorage.getItem(TOKEN_KEY);
  if (savedToken) {
    tokenInput.value = savedToken;
    if (saveToken) saveToken.checked = true;
  }

  function persistToken(value) {
    var token = (value || "").replace(/\s+/g, "");
    if (tokenInput && tokenInput.value !== token) tokenInput.value = token;
    try {
      if (token) window.localStorage.setItem(TOKEN_KEY, token);
      else window.localStorage.removeItem(TOKEN_KEY);
    } catch (error) {}
    if (saveToken) saveToken.checked = !!token;
    var hint = document.getElementById("tokenSavedHint");
    if (hint) {
      hint.textContent = token
        ? "✓ التوكن محفوظ على هذا الجهاز (يُستخدم تلقائيًا). يمكنك إظهاره أو مسحه."
        : "يُحفظ تلقائيًا على هذا الجهاز بعد اللصق. أنشئ Fine-grained token للمستودع ehea1973com-star.github.io بصلاحية Contents: Read and write.";
    }
    return token;
  }

  tokenInput.addEventListener("input", function () {
    persistToken(tokenInput.value);
  });
  tokenInput.addEventListener("change", function () {
    persistToken(tokenInput.value);
  });
  tokenInput.addEventListener("paste", function () {
    setTimeout(function () { persistToken(tokenInput.value); }, 0);
  });

  // reflect saved state on load
  persistToken(tokenInput.value || "");

  function loadReplaceOptions() {
    if (!replacePackageInput) return;
    fetch("data/apps.json?t=" + Date.now(), { cache: "no-store" })
      .then(function (response) { return response.ok ? response.json() : null; })
      .then(function (data) {
        var apps = data && Array.isArray(data.apps) ? data.apps.slice() : [];
        apps = apps.filter(function (app) { return app && (app.package || app.id); });
        apps.sort(function (a, b) {
          return String(a.name || "").localeCompare(String(b.name || ""), "ar");
        });
        replacePackageInput.innerHTML = '<option value="">تطبيق جديد / بدون استبدال</option>' + apps.map(function (app) {
          var pkg = app.package || app.id || "";
          var label = (app.name || pkg) + " — " + pkg;
          return '<option value="' + escapeHtml(pkg) + '">' + escapeHtml(label) + '</option>';
        }).join("");
      })
      .catch(function () {});
  }
  loadReplaceOptions();

  if (toggleToken) {
    toggleToken.addEventListener("click", function () {
      var show = tokenInput.type === "password";
      tokenInput.type = show ? "text" : "password";
      toggleToken.textContent = show ? "إخفاء التوكن" : "إظهار التوكن";
    });
  }

  function setStatus(message, type) {
    statusBox.textContent = message;
    statusBox.className = "admin-status show" + (type ? " " + type : "");
  }

  function clearStatus() {
    statusBox.textContent = "";
    statusBox.className = "admin-status";
  }

  function encodePath(path) {
    return path.split("/").map(encodeURIComponent).join("/");
  }

  function fileUrl(path) {
    return API + encodePath(path) + "?ref=" + encodeURIComponent(BRANCH);
  }

  function headers(token, json) {
    var result = {
      "Accept": "application/vnd.github+json",
      "Authorization": "Bearer " + token,
      "X-GitHub-Api-Version": "2022-11-28"
    };
    if (json) result["Content-Type"] = "application/json";
    return result;
  }

  async function apiError(response) {
    var message = "HTTP " + response.status;
    try {
      var data = await response.json();
      if (data && data.message) message += ": " + data.message;
    } catch (error) {
      try {
        var text = await response.text();
        if (text) message += ": " + text.slice(0, 180);
      } catch (ignored) {}
    }
    return new Error(message);
  }

  async function getFile(path, token) {
    var response = await fetch(fileUrl(path), {
      method: "GET",
      headers: headers(token, false),
      cache: "no-store"
    });
    if (response.status === 404) return null;
    if (!response.ok) throw await apiError(response);
    return response.json();
  }

  async function putFile(path, base64, message, sha, token) {
    var body = {
      message: message,
      content: base64,
      branch: BRANCH
    };
    if (sha) body.sha = sha;
    var response = await fetch(API + encodePath(path), {
      method: "PUT",
      headers: headers(token, true),
      body: JSON.stringify(body)
    });
    if (!response.ok && (response.status === 409 || response.status === 422)) {
      var latest = await getFile(path, token);
      if (latest && latest.sha && latest.sha !== sha) {
        body.sha = latest.sha;
        response = await fetch(API + encodePath(path), {
          method: "PUT",
          headers: headers(token, true),
          body: JSON.stringify(body)
        });
      }
    }
    if (!response.ok) throw await apiError(response);
    return response.json();
  }

  function bytesToBase64(bytes) {
    var binary = "";
    var chunk = 0x8000;
    for (var index = 0; index < bytes.length; index += chunk) {
      binary += String.fromCharCode.apply(null, bytes.subarray(index, index + chunk));
    }
    return btoa(binary);
  }

  function base64ToBytes(base64) {
    var clean = String(base64).replace(/\s/g, "");
    var binary = atob(clean);
    var bytes = new Uint8Array(binary.length);
    for (var index = 0; index < binary.length; index += 1) {
      bytes[index] = binary.charCodeAt(index);
    }
    return bytes;
  }

  function decodeContent(file) {
    if (!file || !file.content) return "";
    var bytes = base64ToBytes(file.content);
    if (window.TextDecoder) return new TextDecoder("utf-8").decode(bytes);
    return decodeURIComponent(escape(atob(String(file.content).replace(/\s/g, ""))));
  }

  function encodeText(text) {
    if (window.TextEncoder) return bytesToBase64(new TextEncoder().encode(text));
    return btoa(unescape(encodeURIComponent(text)));
  }

  function readFile(file) {
    return new Promise(function (resolve, reject) {
      var reader = new FileReader();
      reader.onload = function () { resolve(reader.result); };
      reader.onerror = function () { reject(new Error("تعذر قراءة الملف.")); };
      reader.readAsArrayBuffer(file);
    });
  }

  function fileExtension(file, fallback) {
    var name = file && file.name ? String(file.name) : "";
    var dot = name.lastIndexOf(".");
    var ext = dot >= 0 ? name.slice(dot + 1).toLowerCase() : "";
    if (/^(png|jpe?g|webp|gif|bmp|svg|avif|heic|heif)$/.test(ext)) {
      return ext === "jpeg" ? "jpg" : ext;
    }
    var type = file && file.type ? String(file.type).toLowerCase() : "";
    var match = /^image\/([a-z0-9.+-]+)$/.exec(type);
    if (match) {
      return match[1] === "jpeg" ? "jpg" : match[1];
    }
    return fallback || "png";
  }

  function loadImageFile(file) {
    return new Promise(function (resolve, reject) {
      var settled = false;
      var objectUrl = "";
      var timer = setTimeout(function () {
        finish(new Error("تعذر فتح الصورة."), null);
      }, 15000);
      function finish(error, image) {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        if (objectUrl) {
          try { URL.revokeObjectURL(objectUrl); } catch (e) {}
          objectUrl = "";
        }
        if (error) reject(error);
        else resolve(image);
      }
      function loadDataUrl() {
        var reader = new FileReader();
        reader.onload = function () {
          var image = new Image();
          image.onload = function () { finish(null, image); };
          image.onerror = function () { finish(new Error("تعذر فتح الصورة."), null); };
          image.src = String(reader.result || "");
        };
        reader.onerror = function () { finish(new Error("تعذر قراءة الصورة."), null); };
        reader.readAsDataURL(file);
      }
      function loadBitmap() {
        if (!window.createImageBitmap) {
          loadDataUrl();
          return;
        }
        try {
          window.createImageBitmap(file).then(function (bitmap) {
            finish(null, bitmap);
          }).catch(function () {
            loadDataUrl();
          });
        } catch (e) {
          loadDataUrl();
        }
      }
      try { objectUrl = URL.createObjectURL(file); } catch (e) { objectUrl = ""; }
      if (!objectUrl) {
        loadBitmap();
        return;
      }
      var img = new Image();
      img.onload = function () { finish(null, img); };
      img.onerror = function () { loadBitmap(); };
      img.src = objectUrl;
    });
  }

  function readRawImage(file, fallbackExt) {
    return readFile(file).then(function (buf) {
      var bytes = new Uint8Array(buf);
      return {
        base64: bytesToBase64(bytes),
        bytes: bytes,
        ext: fileExtension(file, fallbackExt)
      };
    });
  }

  function resizeScreenshotTo720x1648(file) {
    return loadImageFile(file).then(function (img) {
      try {
        var targetW = 720;
        var targetH = 1648;
        var canvas = document.createElement("canvas");
        canvas.width = targetW;
        canvas.height = targetH;
        var ctx = canvas.getContext("2d");
        var sw = img.naturalWidth || img.width;
        var sh = img.naturalHeight || img.height;
        var scale = Math.max(targetW / sw, targetH / sh);
        var dw = sw * scale;
        var dh = sh * scale;
        var dx = (targetW - dw) / 2;
        var dy = (targetH - dh) / 2;
        ctx.fillStyle = "#000";
        ctx.fillRect(0, 0, targetW, targetH);
        ctx.drawImage(img, dx, dy, dw, dh);
        var dataUrl = canvas.toDataURL("image/jpeg", 0.92);
        var comma = dataUrl.indexOf(",");
        var base64 = comma >= 0 ? dataUrl.slice(comma + 1) : dataUrl;
        var binary = atob(base64);
        var bytes = new Uint8Array(binary.length);
        for (var i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i);
        return { base64: base64, bytes: bytes, ext: "jpg" };
      } catch (err) {
        return readRawImage(file, "jpg");
      }
    }).catch(function () {
      return readRawImage(file, "jpg");
    });
  }

  function resizeFeaturedTo1280x720(file) {
    return loadImageFile(file).then(function (img) {
      try {
        var targetW = 1280;
        var targetH = 720;
        var canvas = document.createElement("canvas");
        canvas.width = targetW;
        canvas.height = targetH;
        var ctx = canvas.getContext("2d");
        var sw = img.naturalWidth || img.width;
        var sh = img.naturalHeight || img.height;
        var scale = Math.max(targetW / sw, targetH / sh);
        var dw = sw * scale;
        var dh = sh * scale;
        var dx = (targetW - dw) / 2;
        var dy = (targetH - dh) / 2;
        ctx.fillStyle = "#000";
        ctx.fillRect(0, 0, targetW, targetH);
        ctx.drawImage(img, dx, dy, dw, dh);
        var dataUrl = canvas.toDataURL("image/jpeg", 0.9);
        var comma = dataUrl.indexOf(",");
        var base64 = comma >= 0 ? dataUrl.slice(comma + 1) : dataUrl;
        var binary = atob(base64);
        var bytes = new Uint8Array(binary.length);
        for (var i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i);
        return { base64: base64, bytes: bytes, ext: "jpg" };
      } catch (err) {
        return readRawImage(file, "jpg");
      }
    }).catch(function () {
      return readRawImage(file, "jpg");
    });
  }

  function prepareIcon(file) {
    var ext = fileExtension(file, "png");
    if (ext === "svg") {
      return readFile(file).then(function (buf) {
        var bytes = new Uint8Array(buf);
        if (bytes.length > 2 * 1024 * 1024) {
          throw new Error("أيقونة SVG أكبر من 2 MB. استخدم PNG أو JPG.");
        }
        return { base64: bytesToBase64(bytes), bytes: bytes, ext: "svg" };
      });
    }
    return loadImageFile(file).then(function (img) {
      try {
        var size = 512;
        var canvas = document.createElement("canvas");
        canvas.width = size;
        canvas.height = size;
        var ctx = canvas.getContext("2d");
        ctx.clearRect(0, 0, size, size);
        var sw = img.naturalWidth || img.width;
        var sh = img.naturalHeight || img.height;
        var scale = Math.max(size / sw, size / sh);
        var dw = sw * scale;
        var dh = sh * scale;
        ctx.drawImage(img, (size - dw) / 2, (size - dh) / 2, dw, dh);
        var outExt = "png";
        var dataUrl = canvas.toDataURL("image/png");
        var comma = dataUrl.indexOf(",");
        var base64 = comma >= 0 ? dataUrl.slice(comma + 1) : dataUrl;
        var binary = atob(base64);
        var bytes = new Uint8Array(binary.length);
        for (var i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i);
        if (bytes.length > 950 * 1024) {
          dataUrl = canvas.toDataURL("image/jpeg", 0.9);
          comma = dataUrl.indexOf(",");
          base64 = comma >= 0 ? dataUrl.slice(comma + 1) : dataUrl;
          binary = atob(base64);
          bytes = new Uint8Array(binary.length);
          for (var j = 0; j < binary.length; j += 1) bytes[j] = binary.charCodeAt(j);
          outExt = "jpg";
        }
        return { base64: base64, bytes: bytes, ext: outExt };
      } catch (err) {
        return readRawImage(file, ext);
      }
    }).catch(function () {
      return readRawImage(file, ext);
    });
  }

  async function sha256(buffer) {
    if (!window.crypto || !window.crypto.subtle) {
      throw new Error("المتصفح لا يدعم حساب SHA-256. استخدم Chrome حديثًا.");
    }
    var digest = await window.crypto.subtle.digest("SHA-256", buffer);
    return Array.prototype.map.call(new Uint8Array(digest), function (byte) {
      return byte.toString(16).padStart(2, "0");
    }).join("");
  }

  function slug(value) {
    return String(value).trim().replace(/[^A-Za-z0-9._-]+/g, "-").replace(/^-+|-+$/g, "").toLowerCase();
  }

  function formatSize(bytes) {
    if (bytes >= 1024 * 1024) return (bytes / (1024 * 1024)).toFixed(1) + " MB";
    return Math.max(1, Math.round(bytes / 1024)) + " KB";
  }

  async function loadManifest(token) {
    var file = await getFile("apps/manifest.json", token);
    var apps = [];
    if (file && file.content) {
      try {
        var parsed = JSON.parse(decodeContent(file));
        if (Array.isArray(parsed)) apps = parsed;
        else if (parsed && Array.isArray(parsed.apps)) apps = parsed.apps;
      } catch (error) {
        apps = [];
      }
    }
    return { file: file, apps: apps };
  }

  async function updateChecksums(filename, hash, token) {
    var file = await getFile("apps/SHA256SUMS.txt", token);
    var lines = [];
    if (file && file.content) {
      lines = decodeContent(file).split(/\r?\n/).filter(function (line) {
        return line.trim() && line.indexOf(filename) === -1;
      });
    }
    lines.push(hash + "  " + filename);
    lines.sort(checksumCompare);
    await putFile(
      "apps/SHA256SUMS.txt",
      encodeText(lines.join("\n") + "\n"),
      "Update SHA-256 checksums",
      file ? file.sha : null,
      token
    );
  }

  function escapeHtml(value) {
    return String(value == null ? "" : value).replace(/[&<>"']/g, function (ch) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[ch];
    });
  }

  function findArrayAssignment(text, name) {
    var re = new RegExp("(?:const|var|let)\\s+" + name + "\\s*=\\s*", "m");
    var match = re.exec(text);
    if (!match) return null;
    var start = match.index + match[0].length;
    if (text.charAt(start) !== "[") return null;
    var depth = 0;
    var quote = "";
    var escaped = false;
    for (var index = start; index < text.length; index += 1) {
      var ch = text.charAt(index);
      if (quote) {
        if (escaped) escaped = false;
        else if (ch === "\\") escaped = true;
        else if (ch === quote) quote = "";
        continue;
      }
      if (ch === '"' || ch === "'" || ch === "`") {
        quote = ch;
        continue;
      }
      if (ch === "[") depth += 1;
      else if (ch === "]") {
        depth -= 1;
        if (depth === 0) return { start: start, end: index + 1, text: text.slice(start, index + 1) };
      }
    }
    return null;
  }

  function buildCatalogFromData(apps) {
    return (Array.isArray(apps) ? apps : []).filter(function (app) {
      return app && app.name && (app.download || app.external);
    }).map(function (app) {
      var entry = {
        id: app.id || app.package || slug(app.name),
        name: app.name,
        version: app.version || "",
        size: app.size || "",
        platform: app.platform || "Android 5.0+",
        languages: app.languages || "عربي / English",
        category: app.category || "tools",
        icon: app.icon || "assets/icons/system.svg",
        iconClass: app.iconClass || "icon-cyan",
        description: app.description || "",
        download: app.download || "",
        sha256: app.sha256 || "",
        type: app.type || "APK"
      };
      if (app.package) entry.package = app.package;
      if (app.external) entry.external = app.external;
      if (app.activation) entry.activation = app.activation;
      if (app.featured) entry.featured = app.featured;
      if (Array.isArray(app.screenshots) && app.screenshots.length) entry.screenshots = app.screenshots.slice();
      return entry;
    });
  }

  function buildInlineFromData(apps) {
    return (Array.isArray(apps) ? apps : []).filter(function (app) {
      return app && app.name && (app.download || app.external);
    }).map(function (app) {
      var description = app.description || "";
      var features = Array.isArray(app.features) ? app.features.filter(Boolean) : [];
      var fullDesc = description;
      if (features.length) {
        fullDesc += (fullDesc ? "\n\n" : "") + "المميزات:\n" + features.map(function (feature) {
          return "- " + feature;
        }).join("\n");
      }
      if (app.platform) fullDesc += "\n\nالمنصة: " + app.platform;
      if (app.languages) fullDesc += "\n\nاللغات: " + app.languages;
      if (app.price) fullDesc += "\n\nالسعر: " + app.price;
      if (app.sha256) fullDesc += "\n\nSHA-256: " + app.sha256;

      var oldVersions = [];
      if (Array.isArray(app.releases)) {
        app.releases.forEach(function (release) {
          if (!release || String(release.version || "") === String(app.version || "")) return;
          oldVersions.push({
            ver: release.version || "",
            date: release.date || "",
            size: release.size || "",
            url: release.url || "",
            sha256: release.sha256 || ""
          });
        });
      }

      return {
        id: app.id || app.package || slug(app.name),
        name: app.name,
        version: app.version || "",
        size: app.size || "",
        icon: app.icon || "assets/icons/system.svg",
        shortDesc: description.slice(0, 120),
        fullDesc: fullDesc,
        downloadUrl: app.download || app.external || "",
        category: app.category || "tools",
        package: app.package || "",
        sha256: app.sha256 || "",
        featured: app.featured || "",
        screenshots: Array.isArray(app.screenshots) ? app.screenshots.slice() : [],
        oldVersions: oldVersions
      };
    });
  }

  async function syncSiteData(app, token, replacePackage) {
    var results = [];
    var dataObj = null;
    var oldPackage = String(replacePackage || "").trim();

    try {
      var dataFile = await getFile("data/apps.json", token);
      if (!dataFile) throw new Error("data/apps.json غير موجود");
      dataObj = JSON.parse(decodeContent(dataFile));
      if (!dataObj || !Array.isArray(dataObj.apps)) throw new Error("بنية data/apps.json غير صحيحة");

      var cat = dataObj.categories || null;
      var today = (app.updatedAt || new Date().toISOString()).slice(0, 10);
      var dataEntry = {
        id: app.id || app.package,
        name: app.name,
        package: app.package,
        developer: app.developer || "يحيى الحمزة",
        category: app.category || "tools",
        categoryLabel: (CATEGORY_NAMES[app.category] || app.category || "أدوات"),
        version: app.version,
        size: app.size,
        sizeBytes: app.sizeBytes || 0,
        platform: "Android 5.0+",
        languages: "عربي/English",
        price: "مجاني",
        icon: app.icon,
        iconClass: "icon-cyan",
        description: app.description || "",
        features: app.features || [],
        download: app.download,
        sha256: app.sha256,
        featured: app.featured || "",
        screenshots: Array.isArray(app.screenshots) ? app.screenshots : [],
        updatedAt: today,
        external: "",
        type: "APK",
        activation: null,
        releases: [{ version: app.version, date: today, size: app.size, file: app.filename || "", url: app.download, sha256: app.sha256 }]
      };

      if (oldPackage && oldPackage !== app.package) {
        dataObj.apps = dataObj.apps.filter(function (cur) {
          return !(cur && (cur.package === oldPackage || cur.id === oldPackage));
        });
      }

      var matched = false;
      for (var i = 0; i < dataObj.apps.length; i += 1) {
        var cur = dataObj.apps[i];
        if (cur && (cur.package === app.package || cur.id === app.id)) {
          var merged = Object.assign({}, cur, dataEntry);
          merged.id = cur.id || dataEntry.id;
          if (!merged.external && cur.external) merged.external = cur.external;
          if (merged.activation == null && cur.activation != null) merged.activation = cur.activation;
          if ((!merged.features || !merged.features.length) && cur.features && cur.features.length) merged.features = cur.features;
          if (!merged.featured && cur.featured) merged.featured = cur.featured;
          if ((!merged.screenshots || !merged.screenshots.length) && cur.screenshots && cur.screenshots.length) merged.screenshots = cur.screenshots;
          var releases = Array.isArray(cur.releases) ? cur.releases.slice() : [];
          var hasRel = releases.some(function (r) { return r && String(r.version) === String(app.version); });
          if (!hasRel && app.version) releases.unshift(dataEntry.releases[0]);
          merged.releases = releases;
          dataObj.apps[i] = merged;
          matched = true;
          break;
        }
      }
      if (!matched) dataObj.apps.unshift(dataEntry);
      if (cat) dataObj.categories = cat;

      var text = JSON.stringify(dataObj, null, 2) + "\n";
      await putFile("data/apps.json", encodeText(text), "Sync data/apps.json: " + app.name, dataFile.sha, token);
      results.push("data/apps.json");
    } catch (e) {
      results.push("data/apps.json (فشل)");
      return results;
    }

    try {
      var catFile = await getFile("assets/catalog.js", token);
      var catalog = buildCatalogFromData(dataObj.apps);
      var catalogText = "window.YAHYA_APP_CATALOG = " + JSON.stringify(catalog, null, 2) + ";\n";
      await putFile("assets/catalog.js", encodeText(catalogText), "Rebuild catalog.js: " + app.name, catFile ? catFile.sha : null, token);
      results.push("assets/catalog.js");
    } catch (e) { results.push("assets/catalog.js (فشل)"); }

    try {
      var inlineFile = await getFile("assets/apps-inline.js", token);
      if (!inlineFile) throw new Error("assets/apps-inline.js غير موجود");
      var inlineText = decodeContent(inlineFile);
      var range = findArrayAssignment(inlineText, "appsData");
      if (!range) throw new Error("appsData غير موجود");
      var inlineArr = buildInlineFromData(dataObj.apps);
      var newInline = inlineText.slice(0, range.start) + JSON.stringify(inlineArr, null, 2) + inlineText.slice(range.end);
      await putFile("assets/apps-inline.js", encodeText(newInline), "Rebuild apps-inline.js: " + app.name, inlineFile.sha, token);
      results.push("assets/apps-inline.js");
    } catch (e) { results.push("assets/apps-inline.js (فشل)"); }

    var stamp = "cb" + Date.now();
    var pages = ["index.html", "sections.html", "apps.html", "app.html", "admin.html", "download.html"];
    for (var p = 0; p < pages.length; p += 1) {
      try {
        var pageFile = await getFile(pages[p], token);
        if (!pageFile) continue;
        var pageText = decodeContent(pageFile);
        var nextText = pageText
          .replace(/(assets\/(?:catalog|apps-inline)\.js\?v=)[^"']+/g, "$1" + stamp)
          .replace(/(assets\/admin\.js\?v=)[^"']+/g, "$1" + stamp);
        if (nextText !== pageText) {
          await putFile(pages[p], encodeText(nextText), "Bust cache: " + pages[p], pageFile.sha, token);
          results.push(pages[p] + " (cache)");
        }
      } catch (e) { results.push(pages[p] + " (كاش فشل)"); }
    }

    try {
      var swFile = await getFile("sw.js", token);
      if (swFile) {
        var swText = decodeContent(swFile);
        var swStamp = "uc-" + new Date().toISOString().replace(/[-:TZ.]/g, "").slice(0, 14);
        var nextSw = swText.replace(/var SW_VERSION = "[^"]*";/, 'var SW_VERSION = "' + swStamp + '";');
        if (nextSw !== swText) {
          await putFile("sw.js", encodeText(nextSw), "Bump service worker cache", swFile.sha, token);
          results.push("sw.js (cache)");
        }
      }
    } catch (e) { results.push("sw.js (كاش فشل)"); }

    return results;
  }

  if (clearToken) {
    clearToken.addEventListener("click", function () {
      persistToken("");
      clearStatus();
      setStatus(tr("token.cleared","تم مسح التوكن من هذا الجهاز."), "ok");
    });
  }

  form.addEventListener("submit", async function (event) {
    event.preventDefault();
    clearStatus();

    var token = persistToken(tokenInput.value);
    var name = document.getElementById("appName").value.trim();
    var packageName = document.getElementById("packageName").value.trim();
    var version = document.getElementById("version").value.trim();
    var description = document.getElementById("description").value.trim();
    var category = categoryInput ? categoryInput.value : "tools";
    var apkInput = document.getElementById("apkFile");
    var file = apkInput.files && apkInput.files[0];
    var iconInput = document.getElementById("iconFile");
    var iconFile = iconInput && iconInput.files ? iconInput.files[0] : null;
    var screenshotFiles = screenshotInput && screenshotInput.files
      ? Array.prototype.slice.call(screenshotInput.files)
      : [];
    var featuredFile = featuredInput && featuredInput.files ? featuredInput.files[0] : null;
    var replacePackage = replacePackageInput ? replacePackageInput.value : "";

    if (!token) return setStatus("أدخل GitHub Token أولًا.", "error");
    if (!file) return setStatus("اختر ملف APK.", "error");
    if (!/\.apk$/i.test(file.name)) return setStatus("الملف يجب أن يكون بصيغة APK.", "error");
    var baseName = String(file.name).replace(/\.apk$/i, "").replace(/[_\s]+/g, "-");
    if (!name) name = baseName || "تطبيق جديد";
    if (!packageName) packageName = "com.yahya." + (slug(baseName) || ("app" + Date.now()));
    if (!version) version = "1.0";
    if (!slug(packageName)) packageName = "com.yahya." + Date.now();
    if (!slug(version)) version = "1.0";
    if (file.size > MAX_SIZE) {
      return setStatus("حجم الملف أكبر من 100 MB. استخدم GitHub Releases لهذا الملف.", "error");
    }
    if (iconFile) {
      var iconExtension = fileExtension(iconFile, "");
      if (!/^(png|jpe?g|webp|gif|bmp|svg)$/.test(iconExtension)) {
        return setStatus("الأيقونة يجب أن تكون PNG أو JPG أو WEBP أو SVG.", "error");
      }
    }
    if (screenshotFiles.length > MAX_SCREENSHOTS) {
      return setStatus("يمكن رفع " + MAX_SCREENSHOTS + " لقطات شاشة كحد أقصى.", "error");
    }
    for (var shotIndex = 0; shotIndex < screenshotFiles.length; shotIndex += 1) {
      var shot = screenshotFiles[shotIndex];
      var shotExtension = fileExtension(shot, "");
      if (!/^(png|jpe?g|webp|gif|bmp)$/.test(shotExtension)) {
        return setStatus("لقطات الشاشة يجب أن تكون PNG أو JPG أو WEBP. حوّل الصورة إذا كانت بصيغة أخرى.", "error");
      }
    }
    if (featuredFile) {
      var featuredExtension = fileExtension(featuredFile, "");
      if (!/^(png|jpe?g|webp|gif|bmp)$/.test(featuredExtension)) {
        return setStatus("الصورة المميزة يجب أن تكون PNG أو JPG أو WEBP.", "error");
      }
    }

    uploadButton.disabled = true;
    uploadButton.textContent = "جارٍ الرفع...";

    try {
      var filename = slug(packageName) + "-v" + slug(version) + ".apk";
      setStatus("جارٍ قراءة الملف وحساب SHA-256...");
      var buffer = await readFile(file);
      var hash = await sha256(buffer);
      var base64 = bytesToBase64(new Uint8Array(buffer));

      setStatus("جارٍ رفع APK إلى GitHub...");
      var existingApk = await getFile("apps/" + filename, token);
      await putFile(
        "apps/" + filename,
        base64,
        "Upload " + filename,
        existingApk ? existingApk.sha : null,
        token
      );

      setStatus("جارٍ قراءة قائمة التطبيقات الحالية...");
      var manifest = await loadManifest(token);
      var existingEntry = manifest.apps.filter(function (app) {
        return app && (app.package === packageName || app.filename === filename);
      })[0] || null;

      var iconPath = existingEntry && /^assets\/[A-Za-z0-9._\/-]+$/.test(existingEntry.icon || "") &&
        (existingEntry.icon || "").indexOf("..") === -1
        ? existingEntry.icon
        : "assets/icons/system.svg";
      if (iconFile) {
        setStatus("جارٍ تجهيز الأيقونة (512×512)...");
        var preparedIcon = await prepareIcon(iconFile);
        var iconName = slug(packageName) + "-" + Date.now() + "." + (preparedIcon.ext || "png");
        iconPath = "assets/uploads/" + iconName;
        setStatus("جارٍ رفع أيقونة التطبيق...");
        await putFile(
          iconPath,
          preparedIcon.base64,
          "Upload icon for " + name,
          null,
          token
        );
      }

      var screenshots = existingEntry && Array.isArray(existingEntry.screenshots)
        ? existingEntry.screenshots.filter(function (path) {
          return /^assets\/[A-Za-z0-9._\/-]+$/.test(path) && path.indexOf("..") === -1;
        })
        : [];
      if (screenshotFiles.length) {
        screenshots = [];
        for (var shotFileIndex = 0; shotFileIndex < screenshotFiles.length; shotFileIndex += 1) {
          var shotFile = screenshotFiles[shotFileIndex];
          setStatus("جارٍ تجهيز لقطة الشاشة " + (shotFileIndex + 1) + " (720×1648)...");
          var processedShot = await resizeScreenshotTo720x1648(shotFile);
          var shotName = slug(packageName) + "-" + Date.now() + "-" + (shotFileIndex + 1) + "." + (processedShot.ext || "jpg");
          var shotPath = "assets/uploads/screens/" + shotName;
          setStatus("جارٍ رفع لقطة الشاشة " + (shotFileIndex + 1) + " من " + screenshotFiles.length + "...");
          var existingShot = await getFile(shotPath, token);
          await putFile(
            shotPath,
            processedShot.base64,
            "Upload screenshot " + (shotFileIndex + 1) + " for " + name,
            existingShot ? existingShot.sha : null,
            token
          );
          screenshots.push(shotPath);
        }
      }

      var featuredPath = existingEntry && /^assets\/[A-Za-z0-9._\/-]+$/.test(existingEntry.featured || "") &&
        (existingEntry.featured || "").indexOf("..") === -1
        ? existingEntry.featured
        : "";
      if (featuredFile) {
        setStatus("جارٍ تجهيز الصورة المميزة (1280×720)...");
        var preparedFeatured = await resizeFeaturedTo1280x720(featuredFile);
        var featuredName = slug(packageName) + "-" + Date.now() + "." + (preparedFeatured.ext || "jpg");
        featuredPath = "assets/uploads/" + featuredName;
        setStatus("جارٍ رفع الصورة المميزة...");
        await putFile(
          featuredPath,
          preparedFeatured.base64,
          "Upload featured image for " + name,
          null,
          token
        );
      }

      setStatus("جارٍ تحديث قائمة التطبيقات...");
      var entry = {
        name: name,
        package: packageName,
        version: version,
        description: description,
        category: category,
        filename: filename,
        size: file.size,
        sha256: hash,
        updatedAt: new Date().toISOString(),
        icon: iconPath,
        featured: featuredPath,
        screenshots: screenshots
      };
      manifest.apps = manifest.apps.filter(function (app) {
        return app && app.package !== packageName && app.filename !== filename &&
          (!replacePackage || app.package !== replacePackage);
      });
      manifest.apps.unshift(entry);
      var manifestText = JSON.stringify({ apps: manifest.apps }, null, 2) + "\n";
      await putFile(
        "apps/manifest.json",
        encodeText(manifestText),
        "Add " + name + " v" + version,
        manifest.file ? manifest.file.sha : null,
        token
      );

      setStatus("جارٍ تحديث بصمات SHA-256...");
      await updateChecksums(filename, hash, token);

      setStatus("جارٍ مزامنة الصفحة الرئيسية وتفاصيل التطبيق...");
      var synced = await syncSiteData({
        id: "app-" + slug(packageName),
        name: name,
        package: packageName,
        version: version,
        size: formatSize(file.size),
        sizeBytes: file.size,
        category: category,
        icon: iconPath,
        description: description,
        features: [],
        download: "apps/" + filename,
        filename: filename,
        sha256: hash,
        featured: featuredPath,
        screenshots: screenshots,
        updatedAt: new Date().toISOString()
      }, token, replacePackage);

      if (saveToken && saveToken.checked) window.localStorage.setItem(TOKEN_KEY, token);
      else window.localStorage.removeItem(TOKEN_KEY);

      setStatus(
        "تم رفع " + name + " " + version + " بنجاح.\n" +
        "القسم: " + (CATEGORY_NAMES[category] || category) + "\n" +
        "الحجم: " + formatSize(file.size) + "\n" +
        "لقطات الشاشة: " + screenshots.length + "\n" +
        "الصورة المميزة: " + (featuredPath ? "نعم" : "لا") + "\n" +
        "SHA-256: " + hash + "\n" +
        "مزامنة: " + synced.join("، ") + "\n" +
        "انتظر دقيقة تقريبًا ثم افتح الصفحة الرئيسية.",
        "ok"
      );
      form.reset();
      tokenInput.value = token;
      if (saveToken) saveToken.checked = !!window.localStorage.getItem(TOKEN_KEY);
    } catch (error) {
      setStatus("فشل الرفع: " + (error && error.message ? error.message : String(error)), "error");
    } finally {
      uploadButton.disabled = false;
      uploadButton.textContent = "رفع التطبيق إلى الموقع";
    }
  });

  // ---- Edit published app (icon/description) ----
  var editAppSelect = document.getElementById("editAppSelect");
  var editIconPreview = document.getElementById("editIconPreview");
  var editIconFile = document.getElementById("editIconFile");
  var editFeaturedPreview = document.getElementById("editFeaturedPreview");
  var editFeaturedFile = document.getElementById("editFeaturedFile");
  var editDescription = document.getElementById("editDescription");
  var editSaveBtn = document.getElementById("editSaveBtn");
  var editReloadBtn = document.getElementById("editReloadBtn");
  var editStatus = document.getElementById("editStatus");
  var editAppMeta = document.getElementById("editAppMeta");
  var editApps = [];
  var editLoaded = false;

  function setEditStatus(message, type) {
    if (!editStatus) return;
    editStatus.textContent = message || "";
    editStatus.className = "admin-status show" + (type ? " " + type : "");
    if (!message) editStatus.className = "admin-status";
  }

  function appKey(app) {
    if (!app) return "";
    return String(app.package || app.id || app.name || "").trim();
  }

  async function loadEditApps() {
    if (!editAppSelect) return;
    setEditStatus("جارٍ تحميل قائمة التطبيقات...", "");
    try {
      var manifestApps = [];
      try {
        var res = await fetch("apps/manifest.json?t=" + Date.now(), { cache: "no-store" });
        if (res && res.ok) {
          var data = await res.json();
          manifestApps = Array.isArray(data) ? data : (data && Array.isArray(data.apps) ? data.apps : []);
        }
      } catch (e) {}
      var catalogApps = (window.YAHYA_APP_CATALOG || []).slice();
      var map = {};
      var list = [];
      function add(app, source) {
        var k = appKey(app);
        if (!k) return;
        if (!map[k]) {
          var item = {};
          for (var p in app) { if (Object.prototype.hasOwnProperty.call(app, p)) item[p] = app[p]; }
          item._key = k;
          item._source = source;
          map[k] = item;
          list.push(item);
        } else {
          var m = map[k];
          if (source === "manifest") {
            if (app.description) m.description = app.description;
            if (app.icon) m.icon = app.icon;
            if (app.name) m.name = app.name;
            if (app.package) m.package = app.package;
            if (app.category) m.category = app.category;
            if (app.version) m.version = app.version;
            if (app.filename) m.filename = app.filename;
          } else {
            if (!m.download && app.download) m.download = app.download;
            if (!m.id && app.id) m.id = app.id;
          }
        }
      }
      catalogApps.forEach(function (a) { add(a, "catalog"); });
      manifestApps.forEach(function (a) { add(a, "manifest"); });
      list.sort(function (a, b) { return String(a.name || a._key).localeCompare(String(b.name || b._key), "ar"); });
      editApps = list;
      editAppSelect.innerHTML = '<option value="">— اختر تطبيقًا —</option>';
      list.forEach(function (a, i) {
        var opt = document.createElement("option");
        opt.value = String(i);
        opt.textContent = (a.name || a._key) + (a.package ? " (" + a.package + ")" : "");
        editAppSelect.appendChild(opt);
      });
      editLoaded = true;
      setEditStatus("تم تحميل " + list.length + " تطبيقًا. اختر تطبيقًا للتعديل.", "ok");
      if (list.length) { editAppSelect.value = "0"; onEditSelect(); }
    } catch (err) {
      setEditStatus("تعذر تحميل القائمة: " + (err && err.message ? err.message : String(err)), "error");
    }
  }

  function onEditSelect() {
    if (!editAppSelect) return;
    var idx = editAppSelect.value;
    var app = (idx !== "" && editApps[Number(idx)]) ? editApps[Number(idx)] : null;
    if (!app) {
      if (editDescription) editDescription.value = "";
      if (editIconPreview) editIconPreview.src = "assets/icons/system.svg";
      if (editFeaturedPreview) editFeaturedPreview.src = "assets/logo.svg";
      if (editAppMeta) editAppMeta.textContent = "";
      if (editIconFile) editIconFile.value = "";
      if (editFeaturedFile) editFeaturedFile.value = "";
      return;
    }
    if (editDescription) editDescription.value = app.description || "";
    if (editIconPreview) editIconPreview.src = (app.icon && typeof app.icon === "string") ? app.icon : "assets/icons/system.svg";
    if (editFeaturedPreview) editFeaturedPreview.src = (app.featured && typeof app.featured === "string") ? app.featured : "assets/logo.svg";
    if (editAppMeta) editAppMeta.textContent = [app.package || app.id || "", app.version || "", app.category || ""].filter(Boolean).join(" • ");
    if (editIconFile) editIconFile.value = "";
    if (editFeaturedFile) editFeaturedFile.value = "";
  }

  async function saveEditApp() {
    if (!editAppSelect) return;
    var idx = editAppSelect.value;
    var app = (idx !== "" && editApps[Number(idx)]) ? editApps[Number(idx)] : null;
    if (!app) return setEditStatus("اختر تطبيقًا أولًا.", "error");
    var token = persistToken(tokenInput ? tokenInput.value : "");
    if (!token) return setEditStatus("أدخل GitHub Token أولًا (في حقل التوكن بالأعلى) بصلاحية Contents: Read and write.", "error");
    var newDesc = editDescription ? String(editDescription.value || "").trim() : (app.description || "");
    var iconFile = editIconFile && editIconFile.files ? editIconFile.files[0] : null;
    var featuredFile = editFeaturedFile && editFeaturedFile.files ? editFeaturedFile.files[0] : null;
    if (editSaveBtn) { editSaveBtn.disabled = true; editSaveBtn.textContent = "جارٍ الحفظ..."; }
    try {
      var iconPath = (app.icon && /^assets\/[A-Za-z0-9._\/-]+$/.test(app.icon) && app.icon.indexOf("..") === -1) ? app.icon : "assets/icons/system.svg";
      if (iconFile) {
        var ext = fileExtension(iconFile, "");
        if (!/^(png|jpe?g|webp|gif|bmp|svg)$/.test(ext)) throw new Error("الأيقونة يجب أن تكون PNG أو JPG أو WEBP أو SVG.");
        var slugKey = slug(app.package || app.id || app.name || "app") || "app";
        setEditStatus("جارٍ تجهيز الأيقونة (512×512)...", "");
        var prepared = await prepareIcon(iconFile);
        iconPath = "assets/uploads/" + slugKey + "-" + Date.now() + "." + (prepared.ext || "png");
        setEditStatus("جارٍ رفع الأيقونة...", "");
        await putFile(iconPath, prepared.base64, "Update icon for " + (app.name || slugKey), null, token);
      }

      setEditStatus("جارٍ تحديث قائمة التطبيقات...", "");
      var manifest = await loadManifest(token);
      var key = app._key || appKey(app);
      var entry = null;
      for (var i = 0; i < manifest.apps.length; i++) {
        var a = manifest.apps[i];
        if (!a) continue;
        var ak = String(a.package || a.name || "");
        if ((app.package && a.package === app.package) || (app.name && a.name === app.name) || ak === key) { entry = a; break; }
      }
      if (!entry) {
        var dl = String(app.download || "");
        var filename = (app.filename || "");
        if (!filename) {
          var m1 = /([^\/?#]+\.apk)(?:[?#]|$)/i.exec(dl);
          var m2 = /([^\/?#]+\.zip)(?:[?#]|$)/i.exec(dl);
          if (m1) filename = m1[1];
          else if (m2) filename = m2[1];
        }
        var ver = String(app.version || "1.0").replace(/^v/i, "");
        var pkg = app.package || "";
        if (!pkg && app.id && String(app.id).indexOf(".") >= 0) pkg = app.id;
        entry = {
          name: app.name || key,
          package: pkg || key,
          version: ver,
          description: newDesc,
          category: app.category || "tools",
          filename: filename || "",
          size: (typeof app.size === "number" ? app.size : 0),
          sha256: app.sha256 || "",
          updatedAt: new Date().toISOString(),
          icon: iconPath,
          featured: app.featured || "",
          screenshots: Array.isArray(app.screenshots) ? app.screenshots : []
        };
        manifest.apps.push(entry);
      } else {
        entry.description = newDesc;
        entry.icon = iconPath;
        entry.updatedAt = new Date().toISOString();
        if (!entry.category && app.category) entry.category = app.category;
      }

      var currentFeatured = entry.featured || app.featured || "";
      var featuredPath = /^assets\/[A-Za-z0-9._\/-]+$/.test(currentFeatured) && currentFeatured.indexOf("..") === -1 ? currentFeatured : "";
      if (featuredFile) {
        var featuredExt = fileExtension(featuredFile, "");
        if (!/^(png|jpe?g|webp|gif|bmp)$/.test(featuredExt)) throw new Error("الصورة المميزة يجب أن تكون PNG أو JPG أو WEBP.");
        var featuredSlug = slug(app.package || app.id || app.name || "app") || "app";
        setEditStatus("جارٍ تجهيز الصورة المميزة (1280×720)...", "");
        var preparedFeatured = await resizeFeaturedTo1280x720(featuredFile);
        featuredPath = "assets/uploads/" + featuredSlug + "-featured-" + Date.now() + "." + (preparedFeatured.ext || "jpg");
        setEditStatus("جارٍ رفع الصورة المميزة...", "");
        await putFile(featuredPath, preparedFeatured.base64, "Update featured image for " + (app.name || featuredSlug), null, token);
      }
      entry.featured = featuredPath;
      var manifestText = JSON.stringify({ apps: manifest.apps }, null, 2) + "\n";
      await putFile("apps/manifest.json", encodeText(manifestText), "Update app details: " + (app.name || key), manifest.file ? manifest.file.sha : null, token);

      setEditStatus("جارٍ مزامنة كل صفحات الموقع...", "");
      var synced = await syncSiteData({
        id: entry.id || app.id || entry.package || app.package || key,
        name: entry.name || app.name || key,
        package: entry.package || app.package || "",
        version: entry.version || app.version || "1.0",
        size: (typeof entry.size === "number" ? formatSize(entry.size) : (app.size || "")),
        sizeBytes: (typeof entry.size === "number" ? entry.size : 0),
        category: entry.category || app.category || "tools",
        icon: iconPath,
        description: newDesc,
        features: app.features || [],
        download: entry.download || app.download || (entry.filename ? "apps/" + entry.filename : (app.filename ? "apps/" + app.filename : "")),
        filename: entry.filename || app.filename || "",
        sha256: entry.sha256 || app.sha256 || "",
        featured: featuredPath,
        screenshots: Array.isArray(entry.screenshots) ? entry.screenshots : (Array.isArray(app.screenshots) ? app.screenshots : []),
        updatedAt: entry.updatedAt || new Date().toISOString()
      }, token);

      app.description = newDesc; app.icon = iconPath; app.featured = featuredPath;
      if (editIconPreview) editIconPreview.src = iconPath;
      if (editFeaturedPreview) editFeaturedPreview.src = featuredPath || "assets/logo.svg";
      setEditStatus("تم حفظ التعديلات لـ " + (app.name || key) + " وتحديث بقية الصفحات.\nالمزامنة: " + synced.join("، ") + "\nقد تحتاج دقيقة أو دقيقتين بعد نشر GitHub Pages.", "ok");
      editLoaded = false;
    } catch (err) {
      setEditStatus("فشل الحفظ: " + (err && err.message ? err.message : String(err)), "error");
    } finally {
      if (editSaveBtn) { editSaveBtn.disabled = false; editSaveBtn.textContent = "حفظ التعديلات"; }
    }
  }

  if (editAppSelect) editAppSelect.addEventListener("change", onEditSelect);
  if (editSaveBtn) editSaveBtn.addEventListener("click", function(){ saveEditApp(); });
  if (editReloadBtn) editReloadBtn.addEventListener("click", function(){ editLoaded = false; loadEditApps(); });
  if (editIconFile) editIconFile.addEventListener("change", function(){
    var f = editIconFile.files && editIconFile.files[0];
    if (f && editIconPreview) {
      try { editIconPreview.src = URL.createObjectURL(f); } catch(e){}
    }
  });
  if (editFeaturedFile) editFeaturedFile.addEventListener("change", function(){
    var f = editFeaturedFile.files && editFeaturedFile.files[0];
    if (f && editFeaturedPreview) {
      try { editFeaturedPreview.src = URL.createObjectURL(f); } catch(e){}
    }
  });
  function maybeLoadEdit() {
    if (adminContent && !adminContent.hidden && !editLoaded && editAppSelect) loadEditApps();
  }
  window.addEventListener("yahya-auth-change", maybeLoadEdit);
  setTimeout(maybeLoadEdit, 300);

  document.addEventListener("yahya:langchange", function () {
    if (toggleToken && tokenInput) {
      var show = tokenInput.type === "text";
      toggleToken.textContent = show ? tr("token.hide","إخفاء التوكن") : tr("token.show","إظهار التوكن");
    }
  });

})();
