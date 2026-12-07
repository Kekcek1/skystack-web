/* Runtime configuration. Edit this file to connect a real global API or ads. */
window.SKYSTACK_CONFIG = {
  version: "1.2.0-web",
  storageKey: "skystack.web.v1",

  /* "auto" = same-origin /api/leaderboard (works with start.cmd / server.mjs).
     Set an absolute URL for another compatible backend, or null to disable. */
  globalApi: "auto",

  /* Demo rewarded ad shown for skins and coin doubling.
     Set provider to a function (onReward, onCancel) => void to plug a real ad SDK. */
  ads: {
    demo: true,
    rewardedSeconds: 3,
    provider: null
  },

  /* The web build is intentionally free of forced interstitials. */
  interstitialEveryRuns: 0
};
