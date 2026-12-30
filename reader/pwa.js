"use strict";

(function () {
  if (!("serviceWorker" in navigator)) return;

  var hadController = Boolean(navigator.serviceWorker.controller);
  var registration = null;

  function showUpdateBanner() {
    var banner = document.getElementById("updateBanner");
    if (banner) banner.hidden = false;
  }

  function watchRegistration(reg) {
    registration = reg;
    if (reg.waiting && hadController) showUpdateBanner();
    reg.addEventListener("updatefound", function () {
      var worker = reg.installing;
      if (!worker) return;
      worker.addEventListener("statechange", function () {
        if (worker.state === "installed" && navigator.serviceWorker.controller && hadController) {
          showUpdateBanner();
        }
      });
    });
  }

  function checkForUpdate() {
    if (registration) registration.update().catch(function () {});
  }

  function registerReaderWorker() {
    navigator.serviceWorker.register("/reader/sw.js", {
      scope: "/reader/",
      updateViaCache: "none"
    }).then(watchRegistration).catch(function () {});
  }

  navigator.serviceWorker.addEventListener("controllerchange", function () {
    if (!hadController) {
      hadController = true;
      return;
    }
    showUpdateBanner();
  });

  var reloadBtn = document.getElementById("reloadUpdateBtn");
  if (reloadBtn) {
    reloadBtn.addEventListener("click", function () {
      window.location.reload();
    });
  }

  document.addEventListener("visibilitychange", function () {
    if (!document.hidden) checkForUpdate();
  });

  if (document.readyState === "complete") registerReaderWorker();
  else window.addEventListener("load", registerReaderWorker);
})();
