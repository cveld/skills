# Troubleshooting

## A selector stops matching / a button can't be found

The portal's markup isn't documented and changes over time. Don't guess at a
replacement selector. Instead:

1. Write a throwaway probe script next to `scripts/src/probe.ts` (same shape:
   `launchContext({ headed: true })`, navigate/click to the state you need).
2. Either:
   - `page.screenshot({ path: "debug.png", fullPage: true })` and view it, or
   - `page.evaluate(...)` to dump element attributes (`name`/`id`/`aria-label`/
     `placeholder`/`className`) for the elements you expect to interact with.
3. Fix the real selector in `scripts/src/commands/*.ts` based on what you found.
4. Delete the probe script and any screenshots — they're throwaway, not part of
   the CLI.

`scripts/src/probe.ts` itself is a different tool: it logs the internal
`/_services/...` API calls a page makes, which is how `read` and `search`
capture stable JSON instead of scraping generated Fluent UI class names.
Run it with `tsx src/probe.ts <page-url>` from `scripts/`.

## `tsx`/esbuild `__name is not defined` error inside `page.evaluate`

tsx/esbuild injects a `__name` helper into named/const functions declared
inside `page.evaluate` callbacks, which does not exist in the browser context
and throws `ReferenceError: __name is not defined`. Inline everything inside
`evaluate` — do not declare named or `const` functions there.

## The portal serves an empty "you're offline" page

feedback.azure.com serves a blank offline shell to non-browser user agents.
`scripts/src/browser.ts` sets a realistic Chrome user agent to avoid this —
if you see the offline shell, check that the UA string is still being applied
and hasn't gone stale (e.g. Chrome version too far behind current).

## Stale Chromium profile lock after a killed run

A `--headed` run that doesn't exit cleanly (killed early, or a second command
launched against the same profile while one is still open) leaves a
`chrome.exe`/`chromium` process running and a stale lockfile/`SingletonLock` in
`scripts/.auth/chromium-profile`, which makes later runs fail with something
like "Opening in existing browser session". Fix: kill the leftover browser
process and delete the lock file(s) in `scripts/.auth/chromium-profile` before
retrying.

## No `<form>` element on the "post idea" page

The page is a Fluent UI React app with no `<form>` ancestor, so the title
input can't be matched via a `form input[type=...]` selector — it's matched by
placeholder/label text instead (see `fillTitle` in
`scripts/src/commands/post.ts`).

## `checkSession` reports "not rendered" on an idea-detail page even when signed in

The header's "Sign out"/"New idea" text (the original positive signed-in signals in
`scripts/src/browser.ts`) only renders on some pages. An idea-detail page instead
shows just an avatar button with `aria-label="Account Menu"` — no text mentioning
sign-out or new ideas. `checkSession` now also treats that "Account Menu" button as a
positive signed-in signal; if this breaks again, dump the header's buttons (tag,
role, aria-label, className) via `page.evaluate` to find what actually renders there
before touching the selector.

## Two "Delete" buttons after clicking Delete

Clicking "Delete" on an idea page opens a confirmation dialog rendered as a
second element also named "Delete" (a Fluent UI Dialog/Layer portal, not a DOM
descendant of the page's action button). After the click there are two
"Delete"-named buttons; `scripts/src/commands/delete.ts` picks the one that is
`isVisible()`.
