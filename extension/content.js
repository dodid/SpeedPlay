(function () {
  "use strict";

  const HIGH_SPEED_THRESHOLD = 2;
  const DEFAULT_SPEED = 1;
  const CONTROL_RESUME_DELAY_MS = 100;
  const trackedVideos = new WeakMap();
  let selectedSpeed = 16;
  let engaged = false;
  let checkpointTimer = 0;
  let checkpointBusy = false;
  let checkpointUserIntervened = false;
  let learnedControl = null;
  let trackingPromptShown = false;
  let lastToggleRequest = 0;
  let toast = null;
  let toastTimer = 0;
  let toastFrame = 0;
  let speedPanel = null;
  let speedPanelFrame = 0;

  const progressEnabled = VideoSpeedProgress.supportsProgressCheckpoints(
    location.hostname
  );
  let pageSupported = progressEnabled;
  const native32Supported = supportsNativeRate(32);

  function supportsNativeRate(rate) {
    const probe = document.createElement("video");
    try {
      probe.playbackRate = rate;
      return Math.abs(probe.playbackRate - rate) < 0.01;
    } catch (_) {
      return false;
    }
  }

  function isUsableVideo(video) {
    const rect = video.getBoundingClientRect();
    return rect.width >= 160 && rect.height >= 90;
  }

  function activeVideo() {
    const videos = Array.from(document.querySelectorAll("video")).filter(isUsableVideo);
    return (
      videos.find((video) => !video.paused && !video.ended) ||
      videos.sort((a, b) => {
        const aRect = a.getBoundingClientRect();
        const bRect = b.getBoundingClientRect();
        return bRect.width * bRect.height - aRect.width * aRect.height;
      })[0]
    );
  }

  function videoFrame(video) {
    const frame = video.closest(
      ".mvp-video-js, .video-js, .mvp-player, .video-player, [class*='player-container']"
    );
    if (!frame) return video;
    const videoRect = video.getBoundingClientRect();
    const frameRect = frame.getBoundingClientRect();
    return frameRect.width >= videoRect.width && frameRect.height >= videoRect.height
      ? frame
      : video;
  }

  function setSpeed(video) {
    const nativeSpeed = engaged && pageSupported
      ? (selectedSpeed === 32 && !native32Supported ? 16 : selectedSpeed)
      : DEFAULT_SPEED;
    try {
      video.defaultPlaybackRate = nativeSpeed;
      if (video.playbackRate !== nativeSpeed) video.playbackRate = nativeSpeed;
    } catch (error) {
      console.warn("SpeedPlay: this player rejected", nativeSpeed, error);
    }
  }

  function attach(video) {
    if (trackedVideos.has(video)) return;

    const restoreSpeed = () => {
      const expected = engaged && pageSupported
        ? (selectedSpeed === 32 && !native32Supported ? 16 : selectedSpeed)
        : DEFAULT_SPEED;
      if (video.playbackRate !== expected) queueMicrotask(() => setSpeed(video));
    };
    video.addEventListener("loadedmetadata", () => setSpeed(video));
    video.addEventListener("ratechange", restoreSpeed);

    trackedVideos.set(video, { control: null, restoreSpeed });
    setSpeed(video);
  }

  function scan(root = document) {
    if (root.nodeType === Node.ELEMENT_NODE && root.matches("video")) attach(root);
    root.querySelectorAll?.("video").forEach(attach);
  }

  function positionToast(video) {
    if (!toast?.isConnected || !video?.isConnected) return;
    const rect = videoFrame(video).getBoundingClientRect();
    toast.style.left = `${rect.left + rect.width / 2}px`;
    toast.style.top = `${rect.top + rect.height / 2}px`;
    toastFrame = requestAnimationFrame(() => positionToast(video));
  }

  function showHighSpeedToast(message) {
    const video = activeVideo();

    if (!toast) {
      toast = document.createElement("div");
      toast.setAttribute("role", "status");
      toast.setAttribute("aria-live", "polite");
      Object.assign(toast.style, {
        position: "fixed",
        transform: "translate(-50%, -50%)",
        zIndex: "2147483647",
        maxWidth: "min(420px, 80vw)",
        padding: "12px 18px",
        borderRadius: "8px",
        background: "rgba(20, 20, 20, 0.88)",
        color: "white",
        font: "500 14px/1.45 system-ui, sans-serif",
        textAlign: "center",
        boxShadow: "0 4px 18px rgba(0, 0, 0, 0.3)",
        pointerEvents: "none",
        opacity: "0",
        transition: "opacity 160ms ease"
      });
      document.documentElement.appendChild(toast);
    }

    toast.textContent = message || `High-speed mode active at ${selectedSpeed}×. Switch to a lower resolution to reduce buffering.`;
    toast.style.opacity = "1";
    clearTimeout(toastTimer);
    cancelAnimationFrame(toastFrame);
    if (video) {
      positionToast(video);
    } else {
      toast.style.left = "50%";
      toast.style.top = "50%";
    }
    toastTimer = setTimeout(() => {
      toast.style.opacity = "0";
      cancelAnimationFrame(toastFrame);
    }, 4000);
  }

  function positionSpeedPanel(video) {
    if (!speedPanel?.isConnected || speedPanel.hidden || !video?.isConnected) return;
    const rect = videoFrame(video).getBoundingClientRect();
    const width = Math.min(184, Math.max(152, rect.width - 32));
    speedPanel.style.width = `${width}px`;
    const right = Math.min(window.innerWidth - 10, rect.right - 16);
    speedPanel.style.left = `${Math.max(width + 10, right)}px`;
    speedPanel.style.top = `${Math.max(10, rect.top + 16)}px`;
  }

  function requestSpeedPanelPosition() {
    if (!speedPanel?.isConnected || speedPanel.hidden) return;
    cancelAnimationFrame(speedPanelFrame);
    speedPanelFrame = requestAnimationFrame(() => {
      const video = activeVideo();
      if (video) positionSpeedPanel(video);
    });
  }

  function hideSpeedPanel() {
    cancelAnimationFrame(speedPanelFrame);
    if (speedPanel) speedPanel.hidden = true;
  }

  function updateSpeedPanel() {
    if (!speedPanel) return;
    speedPanel.querySelectorAll("input[name='vsc-speed']").forEach((input) => {
      const checked = Number(input.value) === selectedSpeed;
      const label = input.closest("label");
      input.checked = checked;
      input.style.borderColor = checked ? "#34d399" : "#94a3b8";
      input.style.background = checked ? "#34d399" : "transparent";
      input.style.boxShadow = checked ? "inset 0 0 0 4px #10231f" : "none";
      label.style.color = checked ? "#ffffff" : "#d7dde7";
      label.style.background = checked
        ? "linear-gradient(135deg, rgba(52, 211, 153, 0.18), rgba(52, 211, 153, 0.08))"
        : "rgba(255, 255, 255, 0.055)";
      label.style.borderColor = checked
        ? "rgba(52, 211, 153, 0.55)"
        : "rgba(255, 255, 255, 0.08)";
    });
  }

  function disableHighSpeed() {
    engaged = false;
    hideSpeedPanel();
    applyCurrentState();
    sendState();
    showHighSpeedToast("高速播放已关闭。点击扩展按钮可重新开启。");
  }

  function selectSpeed(speed) {
    if (speed !== 16 && (speed !== 32 || !native32Supported)) return;
    selectedSpeed = speed;
    updateSpeedPanel();
    applyCurrentState();
    sendState();
    showHighSpeedToast(
      speed === 32
        ? "已切换至 32×。如有卡顿，请降低视频清晰度。"
        : "已切换至 16×。如有卡顿，请降低视频清晰度。"
    );
  }

  function createSpeedOption(speed, description) {
    const label = document.createElement("label");
    Object.assign(label.style, {
      display: "flex",
      alignItems: "center",
      gap: "10px",
      minHeight: "48px",
      padding: "7px 10px",
      border: "1px solid rgba(255, 255, 255, 0.08)",
      borderRadius: "9px",
      boxSizing: "border-box",
      cursor: "pointer",
      color: "#d7dde7",
      background: "rgba(255, 255, 255, 0.055)",
      userSelect: "none",
      transition: "background 140ms ease, border-color 140ms ease"
    });
    const input = document.createElement("input");
    input.type = "radio";
    input.name = "vsc-speed";
    input.value = String(speed);
    input.checked = selectedSpeed === speed;
    Object.assign(input.style, {
      appearance: "none",
      WebkitAppearance: "none",
      width: "16px",
      height: "16px",
      flex: "0 0 16px",
      margin: "0",
      border: "2px solid #94a3b8",
      borderRadius: "50%",
      boxSizing: "border-box",
      cursor: "pointer"
    });
    const text = document.createElement("span");
    Object.assign(text.style, { display: "grid", gap: "1px", color: "inherit" });
    const speedText = document.createElement("strong");
    speedText.textContent = `${speed}×`;
    Object.assign(speedText.style, {
      color: "inherit",
      fontSize: "15px",
      fontWeight: "700",
      lineHeight: "1.2"
    });
    const descriptionText = document.createElement("span");
    descriptionText.textContent = description;
    Object.assign(descriptionText.style, {
      color: "inherit",
      fontSize: "12px",
      fontWeight: "500",
      lineHeight: "1.25",
      opacity: "0.82"
    });
    text.append(speedText, descriptionText);
    label.append(input, text);
    return label;
  }

  function showSpeedPanel() {
    const video = activeVideo();
    if (!video) return;

    if (!speedPanel) {
      speedPanel = document.createElement("div");
      speedPanel.setAttribute("role", "group");
      speedPanel.setAttribute("aria-label", "高速播放速度");
      Object.assign(speedPanel.style, {
        position: "fixed",
        transform: "translateX(-100%)",
        zIndex: "2147483647",
        width: "184px",
        padding: "9px",
        border: "1px solid rgba(255, 255, 255, 0.14)",
        borderRadius: "13px",
        boxSizing: "border-box",
        background: "linear-gradient(145deg, rgba(24, 29, 39, 0.97), rgba(13, 17, 24, 0.96))",
        color: "white",
        font: "500 14px/1.35 system-ui, -apple-system, sans-serif",
        boxShadow: "0 10px 30px rgba(0, 0, 0, 0.42), inset 0 1px rgba(255, 255, 255, 0.04)",
        backdropFilter: "blur(14px)",
        WebkitBackdropFilter: "blur(14px)"
      });

      const header = document.createElement("div");
      Object.assign(header.style, {
        display: "flex",
        alignItems: "center",
        justifyContent: "space-between",
        minHeight: "28px",
        margin: "0 1px 7px"
      });
      const title = document.createElement("strong");
      title.textContent = "高速播放";
      Object.assign(title.style, {
        color: "#f8fafc",
        fontSize: "15px",
        fontWeight: "700",
        letterSpacing: "0.01em"
      });
      const close = document.createElement("button");
      close.type = "button";
      close.textContent = "×";
      close.setAttribute("aria-label", "关闭高速播放");
      Object.assign(close.style, {
        width: "26px",
        height: "26px",
        padding: "0",
        border: "1px solid rgba(255, 255, 255, 0.08)",
        borderRadius: "8px",
        boxSizing: "border-box",
        background: "rgba(255, 255, 255, 0.07)",
        color: "#e5e7eb",
        font: "18px/22px system-ui, sans-serif",
        cursor: "pointer",
        transition: "background 120ms ease"
      });
      close.addEventListener("mouseenter", () => {
        close.style.background = "rgba(255, 255, 255, 0.15)";
      });
      close.addEventListener("mouseleave", () => {
        close.style.background = "rgba(255, 255, 255, 0.07)";
      });
      close.addEventListener("click", disableHighSpeed);
      header.append(title, close);

      const choices = document.createElement("div");
      Object.assign(choices.style, { display: "grid", gap: "6px" });
      choices.append(createSpeedOption(16, "兼容性更好"));
      if (native32Supported) choices.append(createSpeedOption(32, "速度更快"));
      choices.addEventListener("change", (event) => {
        selectSpeed(Number(event.target.value));
      });
      speedPanel.append(header, choices);
      document.documentElement.appendChild(speedPanel);
    }

    updateSpeedPanel();
    speedPanel.hidden = false;
    requestSpeedPanelPosition();
  }

  function applyCurrentState() {
    scan();
    document.querySelectorAll("video").forEach(setSpeed);
    scheduleCheckpoint();
  }

  function sendState() {
    chrome.runtime.sendMessage({
      type: "speed-state",
      supported: pageSupported,
      engaged,
      speed: engaged ? selectedSpeed : 1,
      native32Supported
    });
  }

  function toggleHighSpeed(supported) {
    pageSupported = supported === true;
    if (!pageSupported) {
      showHighSpeedToast("此网站暂不支持高速播放。");
      sendState();
      return;
    }
    if (engaged) {
      disableHighSpeed();
      return;
    }
    engaged = true;
    if (selectedSpeed === 32 && !native32Supported) selectedSpeed = 16;
    applyCurrentState();
    sendState();
    showSpeedPanel();
    showHighSpeedToast("高速播放已开启。请在视频右上角选择速度。");
  }

  function stableControl(target) {
    return target.closest?.(
      "button, [role='button'], a, [ng-click], .play, .pause, [class*='play-control'], [class*='toggle-play']"
    ) || target;
  }

  function learnPlayerControl(event) {
    if (!pageSupported || !event.isTrusted) return;
    if (checkpointBusy) {
      checkpointUserIntervened = true;
      return;
    }

    const video = activeVideo();
    if (!video) return;
    attach(video);
    const wasPaused = video.paused;
    const control = stableControl(event.target);

    setTimeout(() => {
      if (!control?.isConnected || video.ended || video.paused === wasPaused) return;
      learnedControl = control;
      trackingPromptShown = true;
      const tracked = trackedVideos.get(video);
      if (tracked) tracked.control = control;
      scheduleCheckpoint();
    }, 100);
  }

  function scheduleCheckpoint(retryDelay) {
    clearTimeout(checkpointTimer);
    checkpointTimer = 0;
    if (!pageSupported || !engaged || selectedSpeed <= HIGH_SPEED_THRESHOLD) return;

    const video = activeVideo();
    const interval = VideoSpeedProgress.reportIntervalMs(
      video?.playbackRate || selectedSpeed
    );
    checkpointTimer = setTimeout(runCheckpoint, retryDelay ?? interval ?? 1000);
  }

  function runCheckpoint() {
    checkpointTimer = 0;
    scan();
    const video = activeVideo();
    const control = video && (trackedVideos.get(video)?.control || learnedControl);
    if (!video || video.paused || video.ended || !control?.isConnected) {
      if (video && !video.paused && !video.ended && !trackingPromptShown) {
        trackingPromptShown = true;
        showHighSpeedToast("请手动点击一次播放器的播放/暂停按钮，以启用学习进度记录。");
      }
      scheduleCheckpoint(1000);
      return;
    }

    checkpointBusy = true;
    checkpointUserIntervened = false;
    control.click();
    setTimeout(() => {
      if (!checkpointUserIntervened && video.paused && !video.ended && control.isConnected) {
        control.click();
      }
      checkpointBusy = false;
      scheduleCheckpoint();
    }, CONTROL_RESUME_DELAY_MS);
  }

  chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
    if (message?.type === "page-support") {
      pageSupported = message.supported === true;
    }
    if (message?.type === "toggle-high-speed") {
      if (message.requestId && message.requestId === lastToggleRequest) return;
      lastToggleRequest = message.requestId || Date.now();
      if (document.querySelector("video")) toggleHighSpeed(message.supported);
    }
    if (message?.type === "get-capabilities") {
      sendResponse({ native32Supported });
    }
  });

  if (window === window.top) {
    chrome.runtime.sendMessage({
      type: "progress-support",
      supported: progressEnabled,
      engaged: false,
      native32Supported
    });
  }
  chrome.runtime.sendMessage({ type: "get-page-support" }, (response) => {
    if (chrome.runtime.lastError) return;
    pageSupported = response?.supported === true;
  });

  document.addEventListener("DOMContentLoaded", () => {
    scan();
    new MutationObserver((mutations) => {
      mutations.forEach((mutation) => mutation.addedNodes.forEach(scan));
      requestSpeedPanelPosition();
    }).observe(document.documentElement, { childList: true, subtree: true });
  });
  document.addEventListener("click", learnPlayerControl, true);
  document.addEventListener("fullscreenchange", requestSpeedPanelPosition);
  window.addEventListener("resize", requestSpeedPanelPosition);
  window.addEventListener("scroll", requestSpeedPanelPosition, true);
  applyCurrentState();

})();
