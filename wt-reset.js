// Wear and Tear – global reset.
// Include as the VERY FIRST script on EVERY page (before tracker.js and burn.js):
//   <script src="/wt-reset.js"></script>
//   <script src="/tracker.js"></script>
//   <script src="/burn.js"></script>
//
// Every browser that opens the site for the first time after RESET_AT starts again from zero:
//  - its own burn, key presses, tracker values, screenshots and visitor number are deleted (once),
//  - traces that other visitors wrote to the server BEFORE RESET_AT are ignored (burn.js).
// To reset everyone again later: set RESET_AT to the moment you upload the new version.
// (Type  new Date().toISOString()  into the browser console to get the current time.)
(function () {
  "use strict";

  var RESET_AT = Date.parse("2026-12-05T00:00:00Z");

  window.WT_RESET_AT = RESET_AT;

  try {
    var done = +localStorage.getItem("wt_reset_done") || 0;
    if (done < RESET_AT) {
      Object.keys(localStorage).forEach(function (k) {
        // delete everything the site stored, including the visitor number (wt2_id / wt2_first):
        // burn.js makes a new one right afterwards
        if (/^wt/.test(k)) localStorage.removeItem(k);
      });
      sessionStorage.clear();
      localStorage.setItem("wt_reset_done", String(RESET_AT));
    }
  } catch (e) {}
})();
