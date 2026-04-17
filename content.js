if (!window.__cofoundersLabFeedBotInitialized) {
  window.__cofoundersLabFeedBotInitialized = true;

const composeTriggerClasses = [
  "flex",
  "h-10",
  "w-full",
  "rounded-md",
  "border",
  "px-3",
  "py-2",
  "text-base",
  "ring-offset-background-v2",
  "file:border-0",
  "file:bg-transparent",
  "file:text-sm",
  "file:font-medium",
  "file:text-foreground-v2",
  "focus-visible:outline-none",
  "focus-visible:ring-2",
  "focus-visible:ring-ring-v2",
  "focus-visible:ring-offset-2",
  "disabled:cursor-not-allowed",
  "disabled:opacity-50",
  "md:text-sm",
  "placeholder:text-muted-foreground",
  "border-primary-v2/20",
  "bg-input-v2",
  "text-foreground-v2",
];

const modalTextareaClasses = [
  "border-1",
  "w-full",
  "rounded",
  "border-border-dark",
  "bg-card-dark",
];

function wait(ms) {
  return new Promise((resolve) => window.setTimeout(resolve, ms));
}

function isVisible(element) {
  if (!(element instanceof HTMLElement)) {
    return false;
  }

  const styles = window.getComputedStyle(element);
  return (
    styles.display !== "none" &&
    styles.visibility !== "hidden" &&
    element.getBoundingClientRect().width > 0 &&
    element.getBoundingClientRect().height > 0
  );
}

function elementHasClasses(element, classNames) {
  if (!(element instanceof HTMLElement)) {
    return false;
  }

  return classNames.every((className) => element.classList.contains(className));
}

function findElementByClasses(classNames, root = document) {
  const elements = root.querySelectorAll("*");
  for (const element of elements) {
    if (isVisible(element) && elementHasClasses(element, classNames)) {
      return element;
    }
  }

  return null;
}

async function waitForElementByClasses(classNames, timeoutMs) {
  const startTime = Date.now();

  while (Date.now() - startTime < timeoutMs) {
    const element = findElementByClasses(classNames);
    if (element) {
      return element;
    }

    await wait(250);
  }

  return null;
}

function triggerRealClick(element) {
  element.scrollIntoView({ block: "center", inline: "center" });
  element.dispatchEvent(
    new MouseEvent("mousedown", { bubbles: true, cancelable: true, view: window })
  );
  element.dispatchEvent(
    new MouseEvent("mouseup", { bubbles: true, cancelable: true, view: window })
  );
  element.click();
}

function setNativeTextareaValue(textarea, value) {
  textarea.focus();

  const prototype = Object.getPrototypeOf(textarea);
  const descriptor = Object.getOwnPropertyDescriptor(prototype, "value");

  if (descriptor?.set) {
    descriptor.set.call(textarea, value);
  } else {
    textarea.value = value;
  }

  textarea.dispatchEvent(new Event("input", { bubbles: true }));
  textarea.dispatchEvent(new Event("change", { bubbles: true }));
}

function findPostButton() {
  const buttons = Array.from(document.querySelectorAll("button"));
  return (
    buttons.find(
      (button) => isVisible(button) && button.textContent?.trim().toLowerCase() === "post"
    ) || null
  );
}

async function postJobToFeed(jobPost) {
  const composeTrigger = await waitForElementByClasses(composeTriggerClasses, 10000);
  if (!composeTrigger) {
    throw new Error("Could not find the feed composer trigger.");
  }

  triggerRealClick(composeTrigger);

  const modalTextarea = await waitForElementByClasses(modalTextareaClasses, 10000);
  if (!modalTextarea) {
    throw new Error("Could not find the modal textarea.");
  }

  setNativeTextareaValue(modalTextarea, jobPost);

  const postButton = await (async () => {
    const startTime = Date.now();

    while (Date.now() - startTime < 10000) {
      const button = findPostButton();
      if (button && !button.disabled) {
        return button;
      }

      await wait(250);
    }

    return null;
  })();

  if (!postButton) {
    throw new Error("Could not find the Post button.");
  }

  triggerRealClick(postButton);
}

chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  if (message?.type === "PING_COFOUNDERSLAB_FEED_BOT") {
    sendResponse({ ok: true });
    return false;
  }

  if (message?.type !== "POST_JOB_TO_FEED") {
    return false;
  }

  postJobToFeed(message.payload?.jobPost || "")
    .then(() => {
      sendResponse({
        ok: true,
        message: "The job post was submitted from the page.",
      });
    })
    .catch((error) => {
      sendResponse({
        ok: false,
        error: error.message || "Posting failed.",
      });
    });

  return true;
});
}
