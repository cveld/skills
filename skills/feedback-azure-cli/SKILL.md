---
name: feedback-azure-cli
description: Search, read, vote on, post, and delete feature-request ideas on feedback.azure.com, the Microsoft feedback portal (Dynamics 365 community / Power Pages) used for Azure, Entra, and other Microsoft product forums. Use when the user wants to check whether a feature request already exists on feedback.azure.com, read an idea's votes/status/comments, upvote an existing idea, or submit a new idea to a Microsoft feedback forum. The portal renders client-side and requires interactive Microsoft sign-in to post or vote, so it cannot be reached with plain HTTP requests — this skill drives it with a bundled Playwright CLI.
license: MIT
compatibility: Requires Node.js and Playwright (chromium). Reading/searching works anonymously; posting or deleting requires one interactive Microsoft sign-in (the `login` command opens a real browser window).
metadata:
  version: "0.1.0"
---

# feedback.azure.com CLI

A TypeScript/Playwright CLI (bundled in `scripts/`) that searches, reads, votes on,
posts, and deletes ideas on [feedback.azure.com](https://feedback.azure.com). Use it
instead of trying to fetch or scrape the site directly — it is a client-side Dynamics
365 community app; a plain HTTP request gets an empty "you're offline" shell.

## Setup (once per machine)

```powershell
cd scripts
npm install
npx playwright install chromium
```

## Finding the forum ID

Every command takes `-f, --forum <id>` (GUID). Get it from the URL of any forum page,
e.g. `https://feedback.azure.com/d365community/forum/<forum-id>`. If the user doesn't
know it, ask them to navigate to the relevant forum and paste the URL, or `search`
against a forum ID you already have and follow a result link to confirm it's the right
one. There is no default — always pass `--forum` explicitly unless the user has
confirmed which forum to use.

## Commands

Run everything from `scripts/`, with `npm run cli -- <command> ...`:

```powershell
npm run cli -- search "<query>" --forum <id>            # anonymous; --json or --raw for machine output
npm run cli -- read <idea-url-or-id>                     # anonymous; --json for machine output
npm run cli -- login                                     # interactive Microsoft sign-in; persists session in scripts/.auth/
npm run cli -- status --forum <id>                       # checks whether the saved session is still valid
npm run cli -- vote <idea-url-or-id>                     # requires login; --remove to remove your vote
npm run cli -- post --forum <id> --title "..." --body-file idea.md --headed --dry-run
npm run cli -- delete <idea-url-or-id>                   # irreversible; requires login
```

## Voting

`vote <idea>` requires login. The portal exposes voting as a single toggle button, so
the command checks your current vote state first and only clicks when it doesn't
already match what was asked — running `vote` twice is safe and reports "Already
voted", it will not silently remove your vote. Pass `--remove` to explicitly remove
your vote instead.

## Workflow for posting an idea

1. **Search first.** Always run `search` for the idea's topic before drafting a post —
   duplicate ideas split votes and Microsoft may close one as a dupe. Read the top few
   results with `read` if the titles look close.
2. **Draft the body** as a markdown or plain-text file (or real HTML if you want
   rendered headings/bold/lists — see "Body formatting" below).
3. **Sign in once**: `npm run cli -- login`. This opens a real, visible browser window;
   the user signs in with their own Microsoft account. The session is then reused by
   later headless runs.
4. **Always dry-run first**: `post --dry-run --headed`. This fills the form and leaves
   the browser open for review; nothing is submitted. Show the user what will be
   posted and get explicit approval before the real submit.
5. **Only after explicit user approval**, run `post` again without `--dry-run`.
   Posting publishes publicly under the user's own Microsoft account and is
   effectively permanent — see "No edit, only delete" below.

Never skip the dry-run step and never post without the user's explicit go-ahead, even
if they approved a similar post earlier in the conversation.

## Body formatting

The description field is a CKEditor 4 rich-text widget. Plain text/markdown is posted
literally (markdown syntax is *not* interpreted). Pass real HTML in the body/body-file
instead (e.g. `<h2>`, `<strong>`, `<ul><li>`, `<a href>`) to get rendered formatting —
the CLI detects HTML automatically by checking for a tag.

## No edit, only delete

The portal has no "edit" action on a posted idea (only Follow/Share/Flag/Delete). If a
post needs correcting after submission, the only path is `delete` followed by a fresh
`post`. Confirm with the user before deleting.

## Troubleshooting

If a command starts failing where it used to work — a selector doesn't match, a
button can't be found, the form layout looks different — the portal's DOM most likely
changed. See [references/troubleshooting.md](references/troubleshooting.md) for how to
diagnose this without guessing at new selectors.
