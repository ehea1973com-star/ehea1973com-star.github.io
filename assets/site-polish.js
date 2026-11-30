(function () {
  var links = document.querySelectorAll(".nav a, .page-nav a");
  var path = window.location.pathname.split("/").pop() || "index.html";
  for (var i = 0; i < links.length; i += 1) {
    var link = links[i];
    var href = link.getAttribute("href") || "";
    if (!href || /^(?:https?:|mailto:|tel:|#)/i.test(href)) continue;
    var target = href.split("#")[0].split("/").pop() || "index.html";
    if (target === path) link.classList.add("active");
  }
}());
