chrome.runtime.onInstalled.addListener(() => {
  const sidePanel = chrome.sidePanel;
  if (!sidePanel?.setPanelBehavior) {
    console.warn("Side panel API not available in this Chrome version.");
    return;
  }
  
  sidePanel.setPanelBehavior({ openPanelOnActionClick: true })
    .catch((error) => console.error("Failed to set side panel behavior", error));
});

chrome.action.onClicked.addListener(async (tab) => {
  const sidePanel = chrome.sidePanel;
  if (!sidePanel?.open) {
    console.warn("Side panel API not available in this Chrome version.");
    return;
  }
  
  try {
    await sidePanel.open({ tabId: tab.id });
  } catch (error) {
    console.error("Failed to open side panel", error);
  }
});

// Function to get hostname from URL
function getHostnameFromUrl(url: string): string {
  try {
    return new URL(url).hostname;
  } catch {
    return "unknown";
  }
}

// Function to send current site to side panel
async function sendCurrentSite() {
  try {
    const tabs = await chrome.tabs.query({ active: true, currentWindow: true });
    if (tabs[0]?.url) {
      const hostname = getHostnameFromUrl(tabs[0].url);
      // Send message to side panel
      chrome.runtime.sendMessage({
        type: 'SITE_CHANGED',
        site: hostname
      }).catch(() => {
        // Side panel might not be open, ignore errors
      });
    }
  } catch (error) {
    console.error("Failed to send current site:", error);
  }
}

// Listen for tab activation (switching between tabs)
chrome.tabs.onActivated.addListener(() => {
  sendCurrentSite();
});

// Listen for tab updates (URL changes within the same tab)
chrome.tabs.onUpdated.addListener((tabId, changeInfo, tab) => {
  if (changeInfo.url && tab.active) {
    sendCurrentSite();
  }
});

// Listen for window focus changes
chrome.windows.onFocusChanged.addListener(() => {
  sendCurrentSite();
});
