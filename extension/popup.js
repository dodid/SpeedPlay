(function () {
  "use strict";

  const BASE_SPEEDS = [1, 2, 4, 16];
  const container = document.getElementById("speeds");
  let native32Supported = false;
  let selectedSpeed = 1;

  function render() {
    const speeds = native32Supported ? [...BASE_SPEEDS, 32] : BASE_SPEEDS;
    const visibleSelection = selectedSpeed === 32 && !native32Supported ? 16 : selectedSpeed;
    container.replaceChildren(
      ...speeds.map((speed) => {
        const button = document.createElement("button");
        button.type = "button";
        button.setAttribute("role", "radio");
        button.textContent = `${speed}×`;
        button.setAttribute("aria-checked", String(speed === visibleSelection));
        button.addEventListener("click", () => select(speed));
        return button;
      })
    );
  }

  async function select(speed) {
    await chrome.storage.sync.set({ playbackSpeed: speed });
    selectedSpeed = speed;
    render();
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    if (tab?.id) {
      chrome.tabs.sendMessage(tab.id, { type: "set-playback-speed", speed }, () => {
        void chrome.runtime.lastError;
      });
    }
  }

  chrome.storage.sync.get({ playbackSpeed: 1 }, ({ playbackSpeed }) => {
    const savedSpeed = Number(playbackSpeed);
    selectedSpeed = BASE_SPEEDS.includes(savedSpeed) || savedSpeed === 32
      ? savedSpeed
      : 1;
    render();
    chrome.tabs.query({ active: true, currentWindow: true }, ([tab]) => {
      if (!tab?.id) return;
      chrome.tabs.sendMessage(tab.id, { type: "get-capabilities" }, (capabilities) => {
        if (chrome.runtime.lastError || !capabilities) return;
        native32Supported = capabilities.native32Supported === true;
        render();
      });
    });
  });
})();
