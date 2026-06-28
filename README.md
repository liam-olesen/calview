# Calview

Liam's Structured week renderer for the `/calview` Claude Code skill. It draws a
Sunday-first week calendar (timed blocks, all-day chips, holiday off bands,
deadline flags, overlap warnings, an hours legend, and a multi-week pager) from
trimmed Structured task data.

The whole engine (CSS, layout math, color mapping, week grouping, pager) lives
here so the skill only has to pass simple task values at runtime.

## Use in a visualize widget

```html
<div id="cal"></div>
<script src="https://cdn.jsdelivr.net/gh/liam-olesen/calview@v1/calview.js"></script>
<script>Calview.render(TASKS, {default: "2026-07-05"});</script>
```

`TASKS` is an array of trimmed Structured tasks. Pass these seven fields per task
straight from `list_tasks` (no other transform needed):

```js
{ day: "2026-07-06", start_time: 13, duration: 90, is_all_day: false,
  color: "#639922", title: "Woodbury Store Locator next steps",
  external_calendar_id: null }
```

`opts.default` is any date inside the week to show first (the pager can flip to
the others). Optional: `opts.mount` (container id, default `cal`), `opts.pxh`
(pixels per hour, default 72).

The engine handles the rest: title cleanup, color/keyword to category mapping
(Meetings, Pelham, Salt Barn, Pittenger, Woodbury, Admin, Personal, Other),
Sun to Sat grouping, grid bounds, holiday detection, Basecamp due-date flags,
overlap warnings, the legend totals, and Basecamp links per project.

## Versioning

`/calview` pins a tag (`@v1`) so jsDelivr serves an immutable, cached copy. To
ship engine changes: commit, `git tag v2`, push the tag, then bump the tag in
the skill.
