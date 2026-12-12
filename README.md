# Daily tools dashboard

**Live site:** [mdabdulsalman.github.io/daily-tools-dashboard](https://mdabdulsalman.github.io/daily-tools-dashboard/)

A home for the one-tool-a-day habit: every small tool I build, the day I built it, and what's next.
Plain HTML, CSS and JS. No build step, no server, no secrets.

## Tabs
- **Tools**: a card for every tool with status (idea, building, launched), date, tags, repo and live links. Search and a status filter.
- **Calendar**: a month view of build days, colour-coded by status. Tap a day to see its tools. Shows the current streak and best run (example entries don't count).
- **Ideas**: a backlog of problems to solve. Add, vote up, remove, or press "Build it" to start today's entry.
- **Log today**: a small form that writes the one line to paste into `data/tools.js`, with a Copy button.

Each tool card also has a **launch checklist** (repo pushed, README, works on phone, live link, shared a post) with a progress bar.
Ideas and checklist ticks are saved in the browser (localStorage), so they stay on the device where you made them.

## Add a new tool
Open `data/tools.js` and add one line to the list:

```js
{ name: "My tool", date: "2026-12-12", status: "building", desc: "What it does in one line.", repo: "https://github.com/you/my-tool", live: "", tags: ["cli"] },
```

Or use the Log today tab to fill it in and copy the line. Dates are `YYYY-MM-DD`, the day you built it.
Delete the entry marked `example: true` once you have real ones.

## Run it
Open `index.html` in a browser. That's it. To host it, turn on GitHub Pages for the repo (Settings > Pages > deploy from branch).
