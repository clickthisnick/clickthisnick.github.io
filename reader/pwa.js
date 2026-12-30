"use strict";

(function () {
  if (!("serviceWorker" in navigator)) return;

  function registerReaderWorker() {
    navigator.serviceWorker.register("/reader/sw.js", {
      scope: "/reader/",
      updateViaCache: "none"
    }).catch(function () {});
  }

  if (document.readyState === "complete") registerReaderWorker();
  else window.addEventListener("load", registerReaderWorker);
})();
