(function () {
  "use strict";

  const INTERVAL_MS = 2000;
  const RESUME_DELAY_MS = 100;
  let busy = false;
  let count = 0;
  let status = null;
  let learnedControl = null;

  function currentVideo() {
    const videos = Array.from(document.querySelectorAll("video"));
    return videos.find((video) => !video.paused && !video.ended) || null;
  }

  function show(message, color = "#2563eb") {
    if (!document.documentElement) return;
    if (!status) {
      status = document.createElement("div");
      status.id = "mooc-progress-reporter-test";
      Object.assign(status.style, {
        position: "fixed",
        top: "12px",
        left: "50%",
        transform: "translateX(-50%)",
        zIndex: "2147483647",
        padding: "8px 12px",
        borderRadius: "7px",
        color: "white",
        font: "600 13px/1.3 system-ui, sans-serif",
        boxShadow: "0 3px 12px rgba(0, 0, 0, .3)",
        pointerEvents: "none"
      });
      document.documentElement.appendChild(status);
    }
    status.style.background = color;
    status.textContent = message;
  }

  function resume(video, control) {
    if (video.paused && !video.ended) control.click();
    setTimeout(() => {
      if (video.paused && !video.ended) {
        show("Progress test: Video.js resume failed", "#b91c1c");
      } else {
        show(`Progress test: checkpoint ${count} at ${video.currentTime.toFixed(1)}s`);
      }
      busy = false;
    }, RESUME_DELAY_MS);
  }

  function checkpoint() {
    if (busy) return;
    const video = currentVideo();
    if (!video) {
      show("Progress test: waiting for a playing video", "#475569");
      return;
    }
    if (!learnedControl?.isConnected) {
      learnedControl = null;
      show("Progress test: manually tap Pause once", "#475569");
      return;
    }

    busy = true;
    count += 1;
    const position = video.currentTime;
    console.info(`MOOC Progress Reporter Test: checkpoint ${count} at ${position.toFixed(1)}s`);

    learnedControl.click();
    setTimeout(() => resume(video, learnedControl), RESUME_DELAY_MS);
  }

  function learnControl(event) {
    if (!event.isTrusted || busy) return;
    const video = currentVideo();
    if (!video) return;
    const clicked = event.target.closest?.(
      "button, [role='button'], a, [ng-click], .play, .pause, [class*='play-control'], [class*='toggle-play']"
    ) || event.target;

    setTimeout(() => {
      if (!video.paused || video.ended || !clicked?.isConnected) return;
      learnedControl = clicked;
      show("Progress test: pause control learned; resuming…", "#15803d");
      setTimeout(() => {
        learnedControl.click();
        show("Progress test: reporting every 2 seconds", "#15803d");
      }, 300);
    }, 0);
  }

  function start() {
    show("Progress test: start video, then manually tap Pause once", "#475569");
    document.addEventListener("click", learnControl, true);
    setInterval(checkpoint, INTERVAL_MS);
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", start, { once: true });
  } else {
    start();
  }
})();
