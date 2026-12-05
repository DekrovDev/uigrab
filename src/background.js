/**
 * UIGrab background service worker (MV3 — Chrome, Edge, Firefox compatible).
 * Uses only `activeTab` + `scripting` on explicit user gesture (no <all_urls>).
 */

async function flashBadge(tabId, text, color = '#ef4444') {
  try {
    await chrome.action.setBadgeText({ tabId, text });
    await chrome.action.setBadgeBackgroundColor({ tabId, color });
    setTimeout(async () => {
      try {
        await chrome.action.setBadgeText({ tabId, text: '' });
      } catch {
        // Tab may already be closed.
      }
    }, 1800);
  } catch {
    // Badge API unavailable on special windows.
  }
}

async function toggleInspectorOnTab(tab) {
  if (!tab || typeof tab.id !== 'number') return;

  try {
    const res = await chrome.tabs.sendMessage(tab.id, { type: 'UIGRAB_TOGGLE' });
    if (res && typeof res.active === 'boolean') {
      await chrome.action.setBadgeText({ tabId: tab.id, text: res.active ? 'ON' : '' });
      if (res.active) {
        await chrome.action.setBadgeBackgroundColor({ tabId: tab.id, color: '#18181b' });
      }
      return;
    }
  } catch {
    // Content scripts are not injected on this tab yet; proceed with injection.
  }

  try {
    await chrome.scripting.executeScript({
      target: { tabId: tab.id },
      files: ['shared/extractor.js', 'content/hud.js']
    });
    const res = await chrome.tabs.sendMessage(tab.id, { type: 'UIGRAB_SET_ACTIVE', active: true });
    if (res && res.active) {
      await chrome.action.setBadgeText({ tabId: tab.id, text: 'ON' });
      await chrome.action.setBadgeBackgroundColor({ tabId: tab.id, color: '#18181b' });
    }
  } catch (err) {
    console.warn('[UIGrab] Cannot inspect this page:', err?.message || err);
    await flashBadge(tab.id, 'N/A');
  }
}

chrome.action.onClicked.addListener(async (tab) => {
  await toggleInspectorOnTab(tab);
});

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message?.type === 'UIGRAB_STATE_CHANGED' && sender.tab && typeof sender.tab.id === 'number') {
    (async () => {
      try {
        await chrome.action.setBadgeText({
          tabId: sender.tab.id,
          text: message.active ? 'ON' : ''
        });
        if (message.active) {
          await chrome.action.setBadgeBackgroundColor({ tabId: sender.tab.id, color: '#18181b' });
        }
      } catch {
        // Ignore closed tabs.
      }
      sendResponse({ ok: true });
    })();
    return true;
  }

  if (message?.type === 'UIGRAB_OPEN_OPTIONS') {
    (async () => {
      try {
        await chrome.runtime.openOptionsPage();
        sendResponse({ ok: true });
      } catch (err) {
        sendResponse({ ok: false, error: String(err) });
      }
    })();
    return true;
  }

  return false;
});
