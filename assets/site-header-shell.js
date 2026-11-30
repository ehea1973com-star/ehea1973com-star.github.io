(function () {
  function closeMenus() {
    var menus = document.querySelectorAll(".floating-vertical-menu");
    for (var i = 0; i < menus.length; i += 1) menus[i].classList.remove("active");
  }

  function toggleMenu(id) {
    var target = document.getElementById(id);
    if (!target) return;
    var isOpen = target.classList.contains("active");
    closeMenus();
    if (!isOpen) target.classList.add("active");
  }

  function changeBrightness(delta) {
    var down = document.querySelector("[data-brightness-down]");
    var up = document.querySelector("[data-brightness-up]");
    if (delta < 0 && down && !down.disabled) down.click();
    if (delta > 0 && up && !up.disabled) up.click();
    var val = document.getElementById("brightness-val");
    var currentLabel = document.querySelector("[data-brightness-level]");
    if (val && currentLabel) val.textContent = currentLabel.textContent;
  }

  function installPWA() {
    var button = document.getElementById("pwaInstall");
    if (button) {
      button.click();
      return;
    }
    var modal = document.getElementById("installModal");
    if (modal) {
      modal.hidden = false;
      return;
    }
    window.location.href = "manifest.webmanifest";
  }

  function openAccount() {
    var button = document.querySelector("[data-account-button]");
    if (button) {
      button.click();
      return;
    }
    window.location.href = "settings.html";
  }

  document.addEventListener("click", function (event) {
    if (!event.target || !event.target.closest) return;
    if (event.target.closest(".floating-vertical-menu") || event.target.closest(".menu-btn")) return;
    closeMenus();
  });

  document.addEventListener("keydown", function (event) {
    if (event.key === "Escape" || event.key === "Esc") {
      closeMenus();
      if (typeof window.closeAppDetails === "function") window.closeAppDetails();
    }
  });

  window.toggleMenu = toggleMenu;
  window.closeMenus = closeMenus;
  window.changeBrightness = changeBrightness;
  window.installPWA = installPWA;
  window.openAccount = openAccount;
})();
