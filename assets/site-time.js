(function () {
  var TIME_ZONE = "Asia/Damascus";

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

  function init() {
    if (!document.body || document.querySelector(".site-time-bar")) return;
    var bar = document.createElement("div");
    bar.className = "site-time-bar";
    bar.setAttribute("role", "status");
    bar.style.cssText = "position:sticky;top:0;z-index:9999;width:100%;height:28px;display:flex;align-items:center;justify-content:center;gap:6px;background:rgba(5,9,20,0.94);border-bottom:1px solid rgba(34,211,238,0.25);color:#e8f6ff;font:700 12px/1 system-ui,-apple-system,Segoe UI,Roboto,sans-serif;letter-spacing:0.2px;backdrop-filter:blur(10px)";
    var value = document.createElement("span");
    value.dir = "ltr";
    value.textContent = timeText();
    var label = document.createElement("span");
    label.textContent = "الآن";
    bar.appendChild(value);
    bar.appendChild(label);
    document.body.insertBefore(bar, document.body.firstChild);

    var headers = document.querySelectorAll(".site-header,.page-nav");
    for (var index = 0; index < headers.length; index += 1) {
      headers[index].style.top = "28px";
    }
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
