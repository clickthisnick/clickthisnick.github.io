"use strict";

(function () {
  if (!("serviceWorker" in navigator)) return;

  function registerGamesWorker() {
    navigator.serviceWorker.register("/games/sw.js", {
      scope: "/games/",
      updateViaCache: "none"
    }).catch(function () {});
  }

  if (document.readyState === "complete") registerGamesWorker();
  else window.addEventListener("load", registerGamesWorker);
})();
