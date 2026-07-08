import { launchContext, waitForApp } from "../browser.js";
import { ideaUrl } from "../config.js";

interface ReadOptions {
  headed?: boolean;
  json?: boolean;
}

/**
 * Read an idea by capturing the JSON the page itself loads:
 *   GET  /_services/apps/community/api/idea/{id}         -> idea attributes
 *   POST /_services/apps/community/api/comments/bypost/  -> comments
 * The DOM uses generated Fluent UI class names, so scraping it is fragile;
 * the API payloads are stable.
 */
export async function readCommand(idea: string, opts: ReadOptions): Promise<void> {
  const context = await launchContext(opts);
  const page = await context.newPage();

  let ideaPayload: any;
  let commentsPayload: any;
  page.on("response", async (response) => {
    const url = response.url();
    try {
      if (/\/_services\/apps\/community\/api\/idea\//.test(url)) {
        ideaPayload = await response.json();
      } else if (url.includes("/_services/apps/community/api/comments/bypost")) {
        commentsPayload = await response.json();
      }
    } catch {
      // Ignore non-JSON responses.
    }
  });

  await page.goto(ideaUrl(idea));
  await waitForApp(page);

  // The comments call can lag behind network idle; give it a moment.
  for (let i = 0; i < 20 && !ideaPayload; i++) await page.waitForTimeout(500);
  if (commentsPayload === undefined) await page.waitForTimeout(2000);

  await context.close();

  if (!ideaPayload) {
    console.error("No idea payload captured; is the URL/ID correct?");
    process.exitCode = 1;
    return;
  }

  const attrs = ideaPayload.Attributes ?? {};
  const comments = (commentsPayload?.Items ?? []).map((item: any) => {
    const a = item.Attributes ?? {};
    return {
      author: a.msdyn_authorname ?? a.msdyn_primaryauthor?.Name,
      createdOn: parseCrmDate(a.createdon),
      text: stripHtml(a.msdyn_comments ?? ""),
    };
  });

  const result = {
    id: attrs.msdyn_cmty_ideaid,
    title: attrs.msdyn_name,
    description: stripHtml(attrs.msdyn_description ?? ""),
    votes: firstByKeyPattern(attrs, /vote/i),
    status: attrs.msdyn_ideastatus?.Name ?? firstByKeyPattern(attrs, /status/i),
    category: attrs.msdyn_category?.Name,
    author: attrs.msdyn_primaryauthor?.Name,
    createdOn: parseCrmDate(attrs.createdon),
    commentCount: attrs.msdyn_commentcount,
    comments,
    url: ideaUrl(idea),
  };

  if (opts.json) {
    console.log(JSON.stringify({ ...result, rawAttributes: attrs }, null, 2));
    return;
  }

  console.log(result.title ?? "(no title)");
  if (result.status !== undefined) console.log(`status:   ${result.status}`);
  if (result.votes !== undefined) console.log(`votes:    ${result.votes}`);
  if (result.category) console.log(`category: ${result.category}`);
  if (result.author) console.log(`author:   ${result.author}`);
  if (result.createdOn) console.log(`created:  ${result.createdOn}`);
  console.log(`url:      ${result.url}\n`);
  if (result.description) console.log(`${result.description}\n`);
  if (comments.length) {
    console.log(`--- ${comments.length} comment(s) ---`);
    for (const c of comments) {
      console.log(`- ${c.author ?? "unknown"} (${c.createdOn ?? "?"}): ${c.text}`);
    }
  }
}

function stripHtml(html: string): string {
  return html
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/\s+/g, " ")
    .trim();
}

/** CRM dates look like "/Date(1523471400000)/". */
function parseCrmDate(value: unknown): string | undefined {
  if (typeof value !== "string") return undefined;
  const match = /\/Date\((\d+)\)\//.exec(value);
  return match ? new Date(Number(match[1])).toISOString().slice(0, 10) : value;
}

function firstByKeyPattern(obj: Record<string, unknown>, pattern: RegExp): unknown {
  for (const [key, value] of Object.entries(obj)) {
    if (pattern.test(key) && (typeof value === "number" || typeof value === "string")) {
      return value;
    }
  }
  return undefined;
}
