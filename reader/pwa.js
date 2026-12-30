"use strict";

(function () {
  if (!("serviceWorker" in navigator)) return;

  function registerReaderWorker() {
    navigator.serviceWorker.register("/reader/sw.js", {
      scope: "/reader/",
      updateViaCache: "none"
    }).catch(function () {});
  }

  var refreshing = false;
  if (navigator.serviceWorker.controller) {
    navigator.serviceWorker.addEventListener("controllerchange", function () {
      if (refreshing) return;
      refreshing = true;
      window.location.reload();
    });
  }

  if (document.readyState === "complete") registerReaderWorker();
  else window.addEventListener("load", registerReaderWorker);
})();
