# Spoiler Shield for YouTube

![Spoiler Shield icon](icons/shield-48.png)

**Hide spoilers, not YouTube.**

A lightweight Chrome and Chromium-based browser extension that hides videos whose titles contain your chosen keywords. Matching video cards disappear completely, including their thumbnails. Everything else stays as normal as possible.

No account access, external service, telemetry, or build step required.

## Features

- Filter recommendations, search results, subscriptions, playlists, Shorts cards, and player end-screen suggestions by title.
- Add keywords or phrases directly from the extension popup, individually or in bulk.
- Enable or disable individual keywords, or pause all filtering with one switch.
- Edit a local JSON file for larger keyword lists and scripted or agent-assisted workflows.
- Preserve unrelated thumbnails, comments, and normal video playback.

## Installation

1. Download or clone this repository.
2. Copy `keywords.example.json` to `keywords.json` in the extension directory (or run `cp -n keywords.example.json keywords.json` on macOS/Linux). Keep any existing `keywords.json` unchanged.
3. Open `chrome://extensions`, enable **Developer mode**, and select **Load unpacked**.
4. Select the repository directory, then pin Spoiler Shield to the toolbar.
5. Refresh any existing YouTube tabs.

## Usage

Open the extension popup, enter a keyword or phrase, and press **Enter** or click **Add**. Paste comma-separated or newline-separated lists to add multiple keywords at once. Duplicate entries are consolidated, and adding an existing keyword enables it again.

Use the search field to find keywords, the checkboxes to enable or disable them, and the × button to remove entries added through the popup. The master switch pauses protection without deleting your rules.

The repository includes a small example in `keywords.example.json`. Your actual `keywords.json` is ignored by Git and stays local to your checkout. Customize it for whatever you want to avoid; do not commit it.

### File-based configuration

Edit `keywords.json` in the extension directory:

```json
{
  "keywords": [
    "Avengers",
    "Doomsday",
    { "keyword": "Doom", "enabled": false }
  ]
}
```

Matching is literal, case-insensitive substring matching. Spaces and Unicode dash variants are normalized. File changes are picked up automatically, typically within three seconds in active tabs. Write valid JSON atomically when updating from a script; malformed files retain the last valid rules.

Popup additions are stored locally in the browser and merged with the file. Per-keyword switches override file defaults. **Reset toggles** restores defaults without deleting popup additions. To delete a file-managed keyword, remove it from the JSON file.

## How it works

Spoiler Shield uses a Manifest V3 content script and a bounded, timer-driven DOM scanner to classify video cards. New cards are briefly masked while being classified; matching cards are hidden in their entirety. Nonmatching and unrecognized cards are released. The original page data is left intact, so toggling a rule restores the affected cards without sending feedback to YouTube's recommendation system.

Tested alongside [uBlock Origin Lite](https://github.com/uBlockOrigin/uBOL-home) in Complete filtering mode on YouTube. No special compatibility settings were needed for feed browsing.

### Limitations

- Filtering is based on titles, not image contents. Unmatched titles, comments, and descriptions can still contain spoilers.
- Reused video cards can briefly display updated titles between scans. The direct watch/Shorts playback guard is best-effort and cannot guarantee that the first frame or audio is hidden.
- YouTube layout changes may require selector updates. Native mobile and TV apps, YouTube Music, and YouTube Studio are outside the extension's scope.

## Development

The extension has no runtime dependencies or build process. Run the rule tests with Node.js:

```sh
node --test tests/*.test.cjs
```

For browser integration tests using isolated Chromium and synthetic YouTube pages:

```sh
npm install --no-save --package-lock=false playwright-core
npx playwright-core install chromium
node tests/browser.cjs
```

Optionally set `PLAYWRIGHT_CORE_PATH` and `CHROMIUM_PATH` to use an existing Playwright Core installation and Chromium executable.

## License

[Apache License 2.0](LICENSE).
