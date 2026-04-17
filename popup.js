const jobPostField = document.getElementById("jobPost");
const submitButton = document.getElementById("submitPost");
const startAutoButton = document.getElementById("startAutoPost");
const stopAutoButton = document.getElementById("stopAutoPost");
const statusElement = document.getElementById("status");

const STORAGE_KEYS = {
  autoPostEnabled: "autoPostEnabled",
  jobPost: "jobPost",
};

function setStatus(message, tone = "") {
  statusElement.textContent = message;
  statusElement.className = tone ? `status ${tone}` : "status";
}

function setButtonsDisabled(disabled) {
  submitButton.disabled = disabled;
  startAutoButton.disabled = disabled;
  stopAutoButton.disabled = disabled;
}

async function loadSavedState() {
  const savedState = await chrome.storage.local.get([
    STORAGE_KEYS.jobPost,
    STORAGE_KEYS.autoPostEnabled,
  ]);

  if (savedState[STORAGE_KEYS.jobPost]) {
    jobPostField.value = savedState[STORAGE_KEYS.jobPost];
  }

  if (savedState[STORAGE_KEYS.autoPostEnabled]) {
    setStatus("Auto post is enabled. The extension will try to post every 5 minutes.", "success");
  } else {
    setStatus("Auto post is currently off.");
  }
}

async function saveJobPost(jobPost) {
  await chrome.storage.local.set({
    [STORAGE_KEYS.jobPost]: jobPost,
  });
}

async function runPostNow() {
  const jobPost = jobPostField.value.trim();

  if (!jobPost) {
    setStatus("Enter a job post before submitting.", "error");
    return false;
  }

  setButtonsDisabled(true);
  setStatus("Posting to CofoundersLab now...");

  try {
    await saveJobPost(jobPost);

    const response = await chrome.runtime.sendMessage({
      type: "RUN_JOB_POST_NOW",
      payload: {
        jobPost,
      },
    });

    if (!response?.ok) {
      throw new Error(response?.error || "Posting failed.");
    }

    setStatus(response.message || "Job post submitted.", "success");
    return true;
  } catch (error) {
    setStatus(error.message || "Posting failed.", "error");
    return false;
  } finally {
    setButtonsDisabled(false);
  }
}

async function startAutoPost() {
  const jobPost = jobPostField.value.trim();

  if (!jobPost) {
    setStatus("Enter a job post before enabling auto post.", "error");
    return;
  }

  setButtonsDisabled(true);
  setStatus("Saving your job post and enabling the 5-minute schedule...");

  try {
    const response = await chrome.runtime.sendMessage({
      type: "START_AUTO_POST",
      payload: {
        jobPost,
      },
    });

    if (!response?.ok) {
      throw new Error(response?.error || "Could not start auto post.");
    }

    setStatus("Auto post is enabled. Keep a CofoundersLab tab open for scheduled posting.", "success");
  } catch (error) {
    setStatus(error.message || "Could not start auto post.", "error");
  } finally {
    setButtonsDisabled(false);
  }
}

async function stopAutoPost() {
  setButtonsDisabled(true);
  setStatus("Stopping automatic posting...");

  try {
    const response = await chrome.runtime.sendMessage({
      type: "STOP_AUTO_POST",
    });

    if (!response?.ok) {
      throw new Error(response?.error || "Could not stop auto post.");
    }

    setStatus("Auto post has been stopped.");
  } catch (error) {
    setStatus(error.message || "Could not stop auto post.", "error");
  } finally {
    setButtonsDisabled(false);
  }
}

submitButton.addEventListener("click", () => {
  runPostNow();
});

startAutoButton.addEventListener("click", () => {
  startAutoPost();
});

stopAutoButton.addEventListener("click", () => {
  stopAutoPost();
});

loadSavedState();
