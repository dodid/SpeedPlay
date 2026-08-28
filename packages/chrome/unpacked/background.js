importScripts("progress-checkpoint.js");

(function () {
  "use strict";

  const ICONS = {
    disabled: { 16: "icons/icon-disabled-16.png", 32: "icons/icon-disabled-32.png" },
    available: { 16: "icons/icon-available-16.png", 32: "icons/icon-available-32.png" },
    active: { 16: "icons/icon-active-16.png", 32: "icons/icon-active-32.png" }
  };
  const supportedTabs = new Map();

  function supportsUrl(url) {
    try {
      return VideoSpeedProgress.supportsProgressCheckpoints(new URL(url).hostname);
    } catch (_) {
      return false;
    }
  }

  function stateFor(message) {
    if (!message.supported) return "disabled";
    if (!message.engaged) return "available";
    return "active";
  }

  function setToolbarState(tabId, message) {
    const state = stateFor(message);
    const titles = {
      disabled: "此网站不支持高速播放",
      available: "高速播放可用 — 点击开启",
      active: "高速播放已开启 — 点击关闭"
    };
    chrome.action.setIcon({ tabId, path: ICONS[state] });
    chrome.action.setTitle({ tabId, title: titles[state] });
  }

  chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
    if (message?.type === "get-page-support" && sender.tab?.id !== undefined) {
      sendResponse({
        supported: supportedTabs.get(sender.tab.id) ?? supportsUrl(sender.tab.url)
      });
      return;
    }
    if (
      (message?.type === "progress-support" || message?.type === "speed-state") &&
      sender.tab?.id !== undefined
    ) {
      setToolbarState(sender.tab.id, {
        supported: message.supported === true,
        engaged: message.engaged === true,
        speed: Number(message.speed),
        native32Supported: message.native32Supported === true
      });
      if (message.type === "progress-support") {
        supportedTabs.set(sender.tab.id, message.supported === true);
        chrome.tabs.sendMessage(
          sender.tab.id,
          { type: "page-support", supported: message.supported === true },
          () => {
            void chrome.runtime.lastError;
          }
        );
      }
    }
  });

  chrome.action.onClicked.addListener((tab) => {
    if (!tab.id) return;
    const supported = supportedTabs.get(tab.id) ?? supportsUrl(tab.url);
    chrome.tabs.sendMessage(
      tab.id,
      { type: "toggle-high-speed", requestId: Date.now(), supported },
      () => {
        void chrome.runtime.lastError;
      }
    );
  });

  chrome.tabs.onUpdated.addListener((tabId, changeInfo) => {
    if (changeInfo.status === "loading") {
      supportedTabs.delete(tabId);
      setToolbarState(tabId, { supported: false });
    }
  });

  chrome.tabs.onRemoved.addListener((tabId) => supportedTabs.delete(tabId));
})();
