# Duplicate Bookmark Finder

Chrome extension that finds duplicate bookmarks and lets you clean them up — delete individually, keep one per group, merge, or export the list to CSV.

## Overview

Chrome's bookmark manager has no notion of duplicates. Save the same page from three devices over five years and you end up with three copies in three folders, with no way to find them.

This extension scans your entire bookmark tree, normalises URLs so trivially different links are recognised as the same page, groups the duplicates, and gives you a review interface before anything is deleted.

Manifest V3. The only permission it requests is `bookmarks` — no network access, no host permissions, nothing leaves the browser.

## Features

- **Duplicate scanning** across the whole bookmark tree
- **URL normalisation** so `http`/`https`, trailing slashes, and similar variations group together
- **Grouping** with configurable grouping mode
- **Keep-one-per-group** with a preview of exactly what will be removed before you commit
- **Merge** duplicate groups
- **Bulk selection** with checkboxes and select-all
- **Search and filter** with match highlighting
- **CSV export** of the duplicate report
- **Favicons and dates** shown per bookmark for context
- **Keyboard navigation**
- **Light and dark themes**, persisted

## Installation

Not on the Chrome Web Store — load it unpacked:

1. Clone or download this repository
   ```bash
   git clone https://github.com/Namans12/bookmark-sorter.git
   ```
2. Open `chrome://extensions` in Chrome
3. Turn on **Developer mode** (top right)
4. Click **Load unpacked** and select the repository folder
5. The extension appears in your toolbar as *Find Duplicate Bookmarks*

Works in any Chromium browser that supports Manifest V3 — Chrome, Edge, Brave, Opera.

## Usage

1. Click the toolbar icon to open the popup
2. Press **Scan** — the extension walks your bookmark tree and groups duplicates
3. Review the groups. Use search to narrow the list
4. Choose an action:
   - **Delete selected** — remove individually checked bookmarks
   - **Keep one from group** — retain your chosen bookmark and delete the rest. A preview shows what will go before you confirm
   - **Merge** — consolidate a group
   - **Export CSV** — save the report without changing anything

Deletions go through Chrome's bookmarks API and are **not undoable from within the extension**. Export to CSV first if you want a record.

## Permissions

| Permission | Why |
|---|---|
| `bookmarks` | Read the bookmark tree and delete entries you select |

That is the complete list. No `host_permissions`, no network requests, no analytics.

## Project Structure

```
manifest.json      MV3 manifest — name, permissions, popup wiring
popup.html         extension popup markup
popup.css          styling, including the theme system
popup.js           all logic — scanning, normalising, grouping, rendering, actions
icons/             16 / 48 / 128 px toolbar icons
```

Everything runs in the popup — there is no background service worker or content script.

## Implementation Notes

- `normalizeUrl()` decides what counts as a duplicate; adjust it there if your definition differs
- `findDuplicates()` does the grouping, `filterAndRender()` handles search and display
- Output is escaped through `escapeHtml` / `escapeAttr` / `escapeRegex`, so bookmark titles containing markup render as text rather than being injected into the popup

## Related Repositories

| Repo | Relationship |
|---|---|
| [`duplicate-app`](https://github.com/Namans12/duplicate-app) | Same idea for files on disk rather than bookmarks |
| [`PicSorter`](https://github.com/Namans12/PicSorter) | Same idea for images |
