(function (root, factory) {
  const api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  root.VideoSpeedProgress = api;
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  "use strict";

  const SUPPORTED_HOSTS = new Set([
    "course.zju.edu.cn",
    "courses.zju.edu.cn"
  ]);
  const TARGET_MEDIA_SECONDS = 80;
  const MIN_WALL_INTERVAL_MS = 2000;

  function supportsProgressCheckpoints(hostname) {
    return SUPPORTED_HOSTS.has(String(hostname).toLowerCase());
  }

  function reportIntervalMs(playbackRate) {
    const rate = Number(playbackRate);
    if (!Number.isFinite(rate) || rate <= 2) return null;
    return Math.max(
      MIN_WALL_INTERVAL_MS,
      Math.floor(TARGET_MEDIA_SECONDS * 1000 / rate)
    );
  }

  return { reportIntervalMs, supportsProgressCheckpoints };
});
