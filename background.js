const ALARM_NAME = "cofounderslab-auto-post";
const AUTO_POST_INTERVAL_MINUTES = 5;
const STORAGE_KEYS = {
  autoPostEnabled: "autoPostEnabled",
  jobPost: "jobPost",
};

async function ensureContentScript(tabId) {
  try {
    const pingResponse = await chrome.tabs.sendMessage(tabId, {
      type: "PING_COFOUNDERSLAB_FEED_BOT",
    });

    if (pingResponse?.ok) {
      return;
    }
  } catch (_error) {
    // Inject the content script when the tab has no active listener yet.
  }

  await chrome.scripting.executeScript({
    target: { tabId },
    files: ["content.js"],
  });
}

async function getTargetTab() {
  const matchingTabs = await chrome.tabs.query({
    url: ["*://*.cofounderslab.com/*"],
  });

  if (!matchingTabs.length) {
    return null;
  }

  const activeTab = matchingTabs.find((tab) => tab.active);
  return activeTab || matchingTabs[0];
}

async function postJobToFeed(jobPost) {
  if (!jobPost?.trim()) {
    throw new Error("No saved job post was found.");
  }

  const targetTab = await getTargetTab();
  if (!targetTab?.id) {
    throw new Error("Open a CofoundersLab tab before running the bot.");
  }

  await ensureContentScript(targetTab.id);

  const response = await chrome.tabs.sendMessage(targetTab.id, {
    type: "POST_JOB_TO_FEED",
    payload: {
      jobPost,
    },
  });

  if (!response?.ok) {
    throw new Error(response?.error || "Posting failed.");
  }

  return response;
}

async function enableAutoPost(jobPost) {
  await chrome.storage.local.set({
    [STORAGE_KEYS.jobPost]: jobPost,
    [STORAGE_KEYS.autoPostEnabled]: true,
  });

  await chrome.alarms.create(ALARM_NAME, {
    periodInMinutes: AUTO_POST_INTERVAL_MINUTES,
  });
}

async function disableAutoPost() {
  await chrome.storage.local.set({
    [STORAGE_KEYS.autoPostEnabled]: false,
  });

  await chrome.alarms.clear(ALARM_NAME);
}

async function restoreAlarmIfNeeded() {
  const savedState = await chrome.storage.local.get([
    STORAGE_KEYS.autoPostEnabled,
  ]);

  if (savedState[STORAGE_KEYS.autoPostEnabled]) {
    await chrome.alarms.create(ALARM_NAME, {
      periodInMinutes: AUTO_POST_INTERVAL_MINUTES,
    });
  }
}

chrome.runtime.onInstalled.addListener(() => {
  restoreAlarmIfNeeded();
});

chrome.runtime.onStartup.addListener(() => {
  restoreAlarmIfNeeded();
});

chrome.alarms.onAlarm.addListener(async (alarm) => {
  if (alarm.name !== ALARM_NAME) {
    return;
  }

  const savedState = await chrome.storage.local.get([
    STORAGE_KEYS.jobPost,
    STORAGE_KEYS.autoPostEnabled,
  ]);

  if (!savedState[STORAGE_KEYS.autoPostEnabled]) {
    return;
  }

  try {
    await postJobToFeed(savedState[STORAGE_KEYS.jobPost] || "");
  } catch (error) {
    console.error("Auto post failed:", error);
  }
});

chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  if (message?.type === "RUN_JOB_POST_NOW") {
    postJobToFeed(message.payload?.jobPost || "")
      .then((response) => {
        sendResponse({
          ok: true,
          message: response.message || "Job post submitted.",
        });
      })
      .catch((error) => {
        sendResponse({
          ok: false,
          error: error.message || "Posting failed.",
        });
      });

    return true;
  }

  if (message?.type === "START_AUTO_POST") {
    enableAutoPost(message.payload?.jobPost || "")
      .then(() => {
        sendResponse({
          ok: true,
          message: "Auto post enabled.",
        });
      })
      .catch((error) => {
        sendResponse({
          ok: false,
          error: error.message || "Could not start auto post.",
        });
      });

    return true;
  }

  if (message?.type === "STOP_AUTO_POST") {
    disableAutoPost()
      .then(() => {
        sendResponse({
          ok: true,
          message: "Auto post stopped.",
        });
      })
      .catch((error) => {
        sendResponse({
          ok: false,
          error: error.message || "Could not stop auto post.",
        });
      });

    return true;
  }

  return false;
});
