(function () {
  var TIME_ZONE = "Asia/Damascus";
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
        timeZone: TIME_ZONE,
        hour: "2-digit",
        minute: "2-digit",
        hourCycle: "h23"
      }).format(new Date());
    } catch (error) {
      var shifted = new Date(Date.now() + 3 * 60 * 60 * 1000);
      value = String(shifted.getUTCHours()).padStart(2, "0") + ":" + String(shifted.getUTCMinutes()).padStart(2, "0");
    }
    var parts = String(value).split(":");
    var hour = String(parseInt(parts[0], 10) || 0);
    var minute = parts[1] || "00";
    return hour + "." + minute;
  }

  function go(input) {
    var query = input.value.replace(/^\s+|\s+$/g, "");
    if (!query) return;
    if (/^https?:\/\//i.test(query)) {
      window.location.href = query;
    } else if (/^(?:www\.|[^\s]+\.[^\s]+\/[^\s]*$)/i.test(query)) {
      window.location.href = "https://" + query;
    } else {
      window.location.href = BASE + "search.html?q=" + encodeURIComponent(query);
    }
  }

  function init() {
    if (!document.body || document.querySelector(".site-time-bar")) return;
    var bar = document.createElement("div");
    bar.className = "site-time-bar";
    bar.setAttribute("role", "search");

    var home = document.createElement("a");
    home.className = "site-bar-home";
    home.href = BASE + "index.html";
    home.innerHTML = '<span aria-hidden="true">⌂</span><span>الرئيسية</span>';

    var form = document.createElement("form");
    form.className = "site-bar-search";
    var input = document.createElement("input");
    input.type = "search";
    input.placeholder = "ابحث في الموقع أو الصق رابطاً...";
    input.setAttribute("aria-label", "بحث سريع");
    var button = document.createElement("button");
    button.type = "submit";
    button.textContent = "اذهب";
    form.appendChild(input);
    form.appendChild(button);
    if (form.addEventListener) {
      form.addEventListener("submit", function (event) {
        if (event.preventDefault) event.preventDefault();
        go(input);
      });
    } else {
      form.attachEvent("onsubmit", function () {
        go(input);
        return false;
      });
    }

    var time = document.createElement("span");
    time.className = "site-bar-time";
    time.dir = "ltr";
    time.textContent = timeText() + " الآن";

    bar.appendChild(home);
    bar.appendChild(form);
    bar.appendChild(time);
    document.body.insertBefore(bar, document.body.firstChild);

    var headers = document.querySelectorAll(".site-header,.page-nav");
    for (var index = 0; index < headers.length; index += 1) {
      headers[index].style.top = "32px";
    }
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
}());
