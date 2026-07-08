import type { Page } from "playwright";
import { launchContext, waitForApp } from "../browser.js";
import { searchUrl } from "../config.js";

export interface SearchResult {
  title: string;
  url: string;
  votes?: string;
  status?: string;
  snippet?: string;
}

interface SearchOptions {
  forum: string;
  headed?: boolean;
  json?: boolean;
  raw?: boolean;
}

/**
 * The portal is a client-side app; the search page fires a POST to
 * /_services/search/{websiteId}. We capture that response for the raw
 * payload and additionally scrape the rendered result cards.
 */
export async function searchCommand(query: string, opts: SearchOptions): Promise<void> {
  const context = await launchContext(opts);
  const page = await context.newPage();

  let apiPayload: unknown;
  page.on("response", async (response) => {
    if (response.url().includes("/_services/search/") && response.request().method() === "POST") {
      try {
        apiPayload = await response.json();
      } catch {
        // Non-JSON response; keep scraping the DOM instead.
      }
    }
  });

  await page.goto(searchUrl(opts.forum, query));
  await waitForApp(page);

  const results = await scrapeResults(page);

  if (opts.raw) {
    console.log(JSON.stringify(apiPayload ?? { error: "no API payload captured" }, null, 2));
  } else if (opts.json) {
    console.log(JSON.stringify(results, null, 2));
  } else if (results.length === 0) {
    console.log(`No results found for "${query}".`);
  } else {
    for (const r of results) {
      console.log(`- ${r.title}`);
      if (r.status) console.log(`  status: ${r.status}`);
      if (r.votes) console.log(`  votes:  ${r.votes}`);
      console.log(`  ${r.url}`);
    }
    console.log(`\n${results.length} result(s).`);
  }

  await context.close();
}

async function scrapeResults(page: Page): Promise<SearchResult[]> {
  // Result cards link to /d365community/idea/{id}; wait briefly in case
  // rendering lags behind the network idle signal.
  const ideaLinks = page.locator('a[href*="/d365community/idea/"]');
  try {
    await ideaLinks.first().waitFor({ timeout: 10000 });
  } catch {
    return [];
  }

  return page.evaluate(() => {
    const seen = new Map<string, { title: string; url: string; votes?: string; status?: string }>();
    for (const a of document.querySelectorAll<HTMLAnchorElement>('a[href*="/d365community/idea/"]')) {
      // Some cards wrap the whole tile in the anchor; prefer the heading inside it.
      const heading = a.querySelector('h1, h2, h3, h4, [class*="title" i]');
      const title = (heading ?? a).textContent?.trim();
      if (!title) continue;
      const url = a.href;
      if (seen.has(url)) continue;

      // Walk up to the card element to find vote count and status labels.
      let votes: string | undefined;
      let status: string | undefined;
      let el: HTMLElement | null = a;
      for (let depth = 0; depth < 5 && el; depth++, el = el.parentElement) {
        const voteEl = el.querySelector('[class*="vote" i], [aria-label*="vote" i]');
        const statusEl = el.querySelector('[class*="status" i], [class*="badge" i]');
        if (!votes && voteEl?.textContent?.trim()) votes = voteEl.textContent.trim();
        if (!status && statusEl?.textContent?.trim()) status = statusEl.textContent.trim();
        if (votes || status) break;
      }
      seen.set(url, { title, url, votes, status });
    }
    return [...seen.values()];
  });
}
