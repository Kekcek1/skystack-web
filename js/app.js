/* Boot SKYSTACK after the DOM is ready. */
(function () {
  "use strict";

  function boot() {
    if (window.SKYSTACK_APP_INSTANCE) return;
    if (!window.SKYSTACK_APP) return;
    window.skyApp = new window.SKYSTACK_APP.App();
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", boot, { once: true });
  } else {
    boot();
  }
})();
