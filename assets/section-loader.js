(function () {
  var part = document.body.getAttribute("data-section") || "";
  var pairs = location.search.replace(/^\?/, "").split("&");
  for (var i = 0; i < pairs.length; i++) {
    var p = pairs[i].split("=");
    if (p[0] === "part" && p.length > 1) {
      try { part = decodeURIComponent(p[1]); } catch (e) { part = p[1]; }
    }
  }
  var host = document.getElementById("sectionHost");
  if (!part || !host) return;
  fetch("sections.html", { cache: "no-store" }).then(function (r) {
    return r.text();
  }).then(function (html) {
    var doc = new DOMParser().parseFromString(html, "text/html");
    var node = doc.getElementById(part);
    if (node) host.appendChild(document.importNode(node, true));
    var extras = ["appModal", "imageModal", "readerModal", "toast", "soundDock"];
    for (var j = 0; j < extras.length; j++) {
      var extra = doc.getElementById(extras[j]);
      if (extra && !document.getElementById(extras[j])) {
        document.body.appendChild(document.importNode(extra, true));
      }
    }
    var script = document.createElement("script");
    script.src = "assets/script.js?v=" + new Date().getTime();
    document.body.appendChild(script);
    var reactions = document.createElement("script");
    reactions.src = "assets/reactions.js?v=" + new Date().getTime();
    document.body.appendChild(reactions);
  }).catch(function () {
    host.innerHTML = "<div class='page-box'><h2>تعذر تحميل القسم</h2><p>افتح <a href='index.html'>الصفحة الرئيسية</a> أو حاول تحديث الصفحة.</p></div>";
  });
})();
