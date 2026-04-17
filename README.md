# CofoundersLab Feed Bot

This Chrome extension opens the CofoundersLab feed composer, fills the modal textarea with your job post, and clicks the `Post` button.

## Files

- `manifest.json`: Chrome extension manifest.
- `popup.html`: Popup UI for pasting the job post.
- `popup.js`: Sends the job post from the popup to the active tab.
- `content.js`: Runs on CofoundersLab pages and performs the posting flow.

## Load the extension

1. Open `chrome://extensions`.
2. Enable **Developer mode**.
3. Click **Load unpacked**.
4. Select this project folder.

## Use it

1. Open a CofoundersLab feed page.
2. Click the extension icon.
3. Paste the job post into the popup.
4. Click **Open modal and post**.

## Notes

- The extension is scoped to `cofounderslab.com`.
- It searches for the composer trigger and modal textarea using the class names you provided.
- If CofoundersLab changes those classes or button labels, the selector logic will need an update.
