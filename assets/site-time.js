(function () {
  var BASE = (function () {
    var script = document.currentScript || (function () {
      var scripts = document.getElementsByTagName("script");
      return scripts[scripts.length - 1];
    }());
    if (script && script.src) {
      return script.src.replace(/assets\/site-time\.js(?:\?[^#]*)?$/, "");
    }
    return window.location.href.replace(/[^/]*$/, "");
  }());

  function timeText() {
    var value;
    try {
      value = new Intl.DateTimeFormat("en-GB", {
        timeZone: "Asia/Damascus",
        hour: "2-digit",
        minute: "2-digit",
        hourCycle: "h23"
      }).format(new Date());
    } catch (error) {
      var shifted = new Date(Date.now() + 3 * 60 * 60 * 1000);
      value = String(shifted.getUTCHours()).padStart(2, "0") + ":" + String(shifted.getUTCMinutes()).padStart(2, "0");
    }
    var parts = String(value).split(":");
    return String(parseInt(parts[0], 10) || 0) + "." + (parts[1] || "00");
  }

  function visitCount() {
    var key = "yahya_visited_pages";
    var list = [];
    try {
      list = JSON.parse(window.localStorage.getItem(key) || "[]");
    } catch (error) {
      list = [];
    }
    if (Object.prototype.toString.call(list) !== "[object Array]") list = [];
    var page = window.location.pathname || "index.html";
    if (list.indexOf(page) === -1) {
      list.push(page);
      try {
        window.localStorage.setItem(key, JSON.stringify(list));
      } catch (error) {
        void 0;
      }
    }
    return list.length;
  }

  function notify(message) {
    var toast = document.getElementById("toast");
    if (!toast) return;
    toast.textContent = message;
    toast.classList.add("show");
    window.setTimeout(function () {
      toast.classList.remove("show");
    }, 1800);
  }

  function openExternal(url) {
    var tab = window.open(url, "_blank", "noopener,noreferrer");
    if (!tab) window.location.href = url;
  }

  function navigate(input) {
    var query = input ? input.value.replace(/^\s+|\s+$/g, "") : "";
    if (!query) return;
    if (/^ehea1973com-star\.github\.io\/?$/i.test(query)) {
      window.location.href = BASE + "index.html";
    } else if (/^https?:\/\//i.test(query)) {
      openExternal(query);
    } else if (/^(?:www\.|[^\s]+\.[^\s]+)/i.test(query)) {
      openExternal("https://" + query);
    } else if (/^site:/i.test(query)) {
      window.location.href = BASE + "search.html?q=" + encodeURIComponent(query.slice(5));
    } else {
      openExternal("https://www.google.com/search?q=" + encodeURIComponent(query));
    }
  }

  function handleOmnibox(event) {
    if (event.key === "Enter" || event.keyCode === 13) {
      if (event.preventDefault) event.preventDefault();
      navigate(document.getElementById("siteOmnibox"));
    }
  }

  function searchSite() {
    navigate(document.getElementById("siteOmnibox"));
  }

  function openGoogle() {
    openExternal("https://www.google.com");
  }

  function copyCurrentUrl() {
    var url = window.location.href;
    function fallback() {
      var area = document.createElement("textarea");
      area.value = url;
      area.setAttribute("readonly", "readonly");
      area.style.position = "fixed";
      area.style.opacity = "0";
      document.body.appendChild(area);
      area.select();
      try {
        document.execCommand("copy");
        notify("تم نسخ الرابط");
      } catch (error) {
        notify("تعذّر نسخ الرابط");
      }
      document.body.removeChild(area);
    }
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(url).then(function () {
        notify("تم نسخ الرابط");
      }, fallback);
    } else {
      fallback();
    }
  }

  window.handleOmnibox = handleOmnibox;
  window.searchSite = searchSite;
  window.openGoogle = openGoogle;
  window.copyCurrentUrl = copyCurrentUrl;

  function init() {
    if (!document.body || document.querySelector(".global-omnibox-header")) return;
    var header = document.createElement("header");
    header.className = "global-omnibox-header";
    header.innerHTML = '<a href="' + BASE + 'index.html" class="nav-btn" title="الرئيسية">🏠</a>' +
      '<div class="omnibox-pill">' +
      '<span class="lock-icon">🔒</span>' +
      '<input type="text" id="siteOmnibox" value="ehea1973com-star.github.io" placeholder="ابحث في جوجل أو اكتب رابطاً لتبويب جديد..." onkeypress="handleOmnibox(event)">' +
      '<button class="search-action" onclick="searchSite()" title="بحث في جوجل">🔍</button>' +
      '</div>' +
      '<button class="nav-btn" onclick="openGoogle()" title="جوجل">🌐</button>' +
      '<span class="omnibox-visits" title="عدد الصفحات التي زرتها">📄 ' + visitCount() + '</span>' +
      '<span class="omnibox-time">' + timeText() + ' الآن</span>' +
      '<button class="nav-btn" onclick="copyCurrentUrl()" title="نسخ الرابط">🔗</button>';
    document.body.insertBefore(header, document.body.firstChild);

    var areas = document.querySelectorAll(".site-header,.page-nav");
    for (var index = 0; index < areas.length; index += 1) {
      areas[index].style.top = "40px";
    }
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
}());
