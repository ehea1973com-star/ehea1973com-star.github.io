(function () {
  "use strict";

  var script = document.currentScript;
  if (!script) {
    var scripts = document.getElementsByTagName("script");
    for (var i = scripts.length - 1; i >= 0; i -= 1) {
      if (scripts[i].src && scripts[i].src.indexOf("site-content.js") >= 0) {
        script = scripts[i];
        break;
      }
    }
  }

  function dataUrl() {
    if (script && script.src) {
      return script.src.replace(/assets\/site-content\.js[^\/]*$/, "data/site-content.json");
    }
    return "data/site-content.json";
  }

  function pageKey() {
    var explicit = document.body ? document.body.getAttribute("data-content-page") : "";
    if (explicit) return explicit;
    var file = String(window.location.pathname || "").split("/").pop() || "index.html";
    file = file.replace(/\.html?$/i, "");
    return file || "index";
  }

  function esc(value) {
    return String(value == null ? "" : value)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function applyBrand(global) {
    if (!global || !global.brand) return;
    var brands = document.querySelectorAll(".site-brand");
    for (var i = 0; i < brands.length; i += 1) {
      brands[i].textContent = global.brand;
    }
  }

  function applyColors(global) {
    var colors = global && global.colors ? global.colors : null;
    if (!colors) return;
    var root = document.documentElement;
    if (colors.text) root.style.setProperty("--text", colors.text);
    if (colors.muted) root.style.setProperty("--muted", colors.muted);
    if (colors.accent) {
      root.style.setProperty("--cyan", colors.accent);
      root.style.setProperty("--blue", colors.accent);
    }
    if (colors.background) root.style.setProperty("--bg", colors.background);
    if (colors.heading) root.style.setProperty("--site-heading", colors.heading);

    var style = document.getElementById("site-content-colors");
    if (!style) {
      style = document.createElement("style");
      style.id = "site-content-colors";
      style.textContent = "h1,h2,h3,h4,h5,h6,.site-brand,.page-title{color:var(--site-heading,var(--text))}";
      (document.head || document.documentElement).appendChild(style);
    }
  }

  function removeProfileHosts() {
    var hosts = document.querySelectorAll(".site-profile-host");
    for (var i = 0; i < hosts.length; i += 1) {
      if (hosts[i].parentNode) hosts[i].parentNode.removeChild(hosts[i]);
    }
  }

  function applyProfile(global) {
    removeProfileHosts();
    var profile = global && global.profile ? global.profile : null;
    if (!profile || !profile.image) return;

    var size = Number(profile.size);
    if (!size || size < 48) size = 120;
    if (size > 320) size = 320;
    var radius = profile.shape === "square" ? "12px" : (profile.shape === "rounded" ? "24px" : "50%");
    var image = document.createElement("img");
    image.src = profile.image;
    image.alt = "الصورة الشخصية";
    image.loading = "lazy";
    image.style.width = size + "px";
    image.style.height = size + "px";
    image.style.objectFit = "cover";
    image.style.borderRadius = radius;
    image.style.display = "block";
    image.style.border = "2px solid rgba(255,255,255,0.22)";
    image.style.boxShadow = "0 12px 28px rgba(0,0,0,0.35)";

    var wrap = document.createElement("div");
    wrap.className = "site-profile-host site-profile-" + (profile.placement || "hero");
    wrap.style.display = "inline-flex";
    wrap.style.alignItems = "center";
    wrap.style.justifyContent = "center";

    if (profile.link) {
      var link = document.createElement("a");
      link.href = profile.link;
      link.target = "_blank";
      link.rel = "noopener noreferrer";
      link.appendChild(image);
      wrap.appendChild(link);
    } else {
      wrap.appendChild(image);
    }

    var placement = profile.placement || "hero";
    if (placement === "header") {
      var header = document.querySelector(".top-navbar");
      if (!header) return;
      wrap.style.marginInlineStart = "10px";
      wrap.style.marginInlineEnd = "10px";
      var brand = header.querySelector(".site-brand");
      if (brand) header.insertBefore(wrap, brand);
      else header.appendChild(wrap);
      return;
    }
    if (placement === "footer") {
      var footer = document.querySelector(".footer-about");
      if (!footer) return;
      wrap.style.marginBottom = "12px";
      footer.insertBefore(wrap, footer.firstChild);
      return;
    }
    if (placement === "floating") {
      wrap.style.position = "fixed";
      wrap.style.left = "16px";
      wrap.style.bottom = "16px";
      wrap.style.zIndex = "9999";
      (document.body || document.documentElement).appendChild(wrap);
      return;
    }
    if (placement === "about") {
      var main = document.querySelector("main");
      if (!main) return;
      wrap.style.margin = "0 auto 18px";
      main.insertBefore(wrap, main.firstChild);
      return;
    }
    var hero = document.querySelector(".hero-content");
    if (!hero) return;
    wrap.style.marginBottom = "16px";
    hero.insertBefore(wrap, hero.firstChild);
  }

  function applyPage(page) {
    if (!page) return;
    var title = page.title == null ? "" : String(page.title);
    var lead = page.lead == null ? "" : String(page.lead);

    if (title.trim()) {
      var titleNode = document.querySelector(".hero h1") ||
        document.querySelector(".gallery-landing h1") ||
        document.querySelector(".page-title") ||
        document.querySelector("main h1");
      if (titleNode) {
        titleNode.innerHTML = esc(title).replace(/\n/g, "<br>");
      }
    }

    if (lead.trim()) {
      var leadNode = document.querySelector(".hero-text") ||
        document.querySelector(".gallery-landing .page-lead") ||
        document.querySelector(".page-lead");
      if (leadNode) leadNode.textContent = lead;
    }
  }

  function apply(data) {
    if (!data) return;
    applyBrand(data.global || {});
    applyColors(data.global || {});
    applyProfile(data.global || {});
    var pages = data.pages || {};
    applyPage(pages[pageKey()]);
  }

  function load() {
    try {
      fetch(dataUrl() + "?t=" + Date.now(), { cache: "no-store" })
        .then(function (response) { return response.ok ? response.json() : null; })
        .then(apply)
        .catch(function () {});
    } catch (error) {}
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", load);
  } else {
    load();
  }
})();
