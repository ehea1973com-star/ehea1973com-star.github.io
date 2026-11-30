(function () {
  var CATEGORIES = [
    { id: "cat-girls", name: "صور بنات", prefix: "cat-girls-", count: 100 },
    { id: "cat-stadiums", name: "ملاعب كرة قدم", prefix: "cat-stadiums-", count: 100 },
    { id: "cat-cars", name: "سيارات", prefix: "cat-cars-", count: 100 },
    { id: "cat-celeb-foreign", name: "مشاهير أجانب", prefix: "cat-celeb-foreign-", count: 100 },
    { id: "cat-celeb-arab", name: "مشاهير عرب", prefix: "cat-celeb-arab-", count: 100 },
    { id: "cat-nature", name: "مناظر طبيعية", prefix: "cat-nature-", count: 60 },
    { id: "cat-players", name: "لاعبو كرة قدم", prefix: "cat-players-", count: 60 },
    { id: "cat-gaming", name: "ألعاب وجيمينج", prefix: "cat-gaming-", count: 60 },
    { id: "cat-cities", name: "مدن وعمارة", prefix: "cat-cities-", count: 60 }
  ];

  function el(tag, className, text) {
    var node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined && text !== null) node.textContent = String(text);
    return node;
  }

  function pad(number) {
    return String(number).length < 3 ? ("00" + number).slice(-3) : String(number);
  }

  function buildCategory(category) {
    var section = el("section", "rich-section reveal gallery-category");
    section.id = category.id;
    section.setAttribute("data-gallery-cat", category.id);
    section.setAttribute("data-gallery-name", category.name);
    section.appendChild(el("span", "eyebrow", "قسم صور"));
    section.appendChild(el("h2", "", category.name));
    section.appendChild(el("p", "", "قسم " + category.name + " — " + category.count + " صورة. اضغط على أي صورة للتكبير أو التحميل."));

    var inline = el("div", "gallery-inline-view");
    inline.hidden = true;
    var inlineImage = document.createElement("img");
    inlineImage.className = "gallery-inline-img";
    inlineImage.src = "";
    inlineImage.alt = "";
    inline.appendChild(inlineImage);
    inline.appendChild(el("div", "gallery-inline-caption", ""));
    section.appendChild(inline);

    var grid = el("div", "gallery-grid");
    for (var index = 1; index <= category.count; index += 1) {
      var src = "assets/gallery/cats/" + category.prefix + pad(index) + ".svg";
      var figure = el("figure", "gallery-item");
      var image = document.createElement("img");
      image.src = src;
      image.alt = category.name;
      image.loading = "lazy";
      image.decoding = "async";
      figure.appendChild(image);
      figure.appendChild(el("figcaption", "", category.name));
      grid.appendChild(figure);
    }
    section.appendChild(grid);
    section.appendChild(el("p", "gallery-end-note", "نهاية قسم " + category.name + "."));
    return section;
  }

  function clearHash() {
    if (!window.history || !window.history.replaceState) return;
    window.history.replaceState(null, "", window.location.pathname + window.location.search);
  }

  function init() {
    var landing = document.getElementById("galleryLanding");
    var shell = document.getElementById("galleryShell");
    var host = document.getElementById("galleryCategories");
    var enter = document.getElementById("galleryEnterBtn");
    var back = document.getElementById("galleryBackBtn");
    if (!landing || !shell || !host) return;

    CATEGORIES.forEach(function (category) {
      host.appendChild(buildCategory(category));
    });

    function show(target) {
      landing.hidden = true;
      shell.hidden = false;
      if (target && target.scrollIntoView) target.scrollIntoView({ block: "start" });
      else if (shell.scrollIntoView) shell.scrollIntoView({ block: "start" });
    }

    function showLanding() {
      shell.hidden = true;
      landing.hidden = false;
      clearHash();
      if (landing.scrollIntoView) landing.scrollIntoView({ block: "start" });
    }

    if (enter) {
      enter.addEventListener("click", function () {
        show(null);
      });
    }

    if (back) {
      back.addEventListener("click", showLanding);
    }

    var hash = String(window.location.hash || "").replace(/^#/, "");
    if (hash) {
      var target = document.getElementById(hash);
      show(target || null);
    }

    window.addEventListener("hashchange", function () {
      var next = String(window.location.hash || "").replace(/^#/, "");
      if (!next) { showLanding(); return; }
      var nextTarget = document.getElementById(next);
      if (nextTarget) show(nextTarget);
    });
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
