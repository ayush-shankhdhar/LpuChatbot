/**
 * Web search utility for fetching real-time LPU information.
 * Multi-strategy: DuckDuckGo Lite (primary) → DuckDuckGo HTML (fallback) → LPU site scrape (last resort)
 */

/**
 * Strategy 1: DuckDuckGo Lite — simpler table-based HTML, easier to parse
 */
async function searchDDGLite(query) {
  const url = `https://lite.duckduckgo.com/lite/?q=${encodeURIComponent(query)}`;

  const res = await fetch(url, {
    headers: {
      "User-Agent":
        "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36",
      Accept: "text/html",
      "Accept-Language": "en-US,en;q=0.9",
    },
  });

  if (!res.ok) return [];

  const html = await res.text();
  const results = [];

  // DDG Lite uses <a class="result-link"> for titles and <td class="result-snippet"> for snippets
  // Results come in groups of 3 <tr>: link row, snippet row, URL row
  const linkMatches = [...html.matchAll(/<a[^>]*class="result-link"[^>]*href="([^"]*)"[^>]*>([\s\S]*?)<\/a>/gi)];
  const snippetMatches = [...html.matchAll(/<td[^>]*class="result-snippet"[^>]*>([\s\S]*?)<\/td>/gi)];

  for (let i = 0; i < Math.min(linkMatches.length, 5); i++) {
    const rawUrl = linkMatches[i][1];
    const title = linkMatches[i][2].replace(/<[^>]*>/g, "").replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&#x27;/g, "'").replace(/&quot;/g, '"').trim();
    const snippet = snippetMatches[i]
      ? snippetMatches[i][1].replace(/<[^>]*>/g, "").replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&#x27;/g, "'").replace(/&quot;/g, '"').trim()
      : "";

    // Extract actual URL from DDG redirect
    let actualUrl = rawUrl;
    try {
      const urlObj = new URL(rawUrl, "https://duckduckgo.com");
      const uddg = urlObj.searchParams.get("uddg");
      if (uddg) actualUrl = decodeURIComponent(uddg);
    } catch {
      // keep rawUrl
    }

    if (title) {
      results.push({ title, snippet: snippet || title, url: actualUrl });
    }
  }

  return results;
}

/**
 * Strategy 2: DuckDuckGo HTML — regular search page, parse each result block
 */
async function searchDDGHTML(query) {
  const url = `https://html.duckduckgo.com/html/?q=${encodeURIComponent(query)}`;

  const res = await fetch(url, {
    method: "POST",
    headers: {
      "User-Agent":
        "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36",
      "Content-Type": "application/x-www-form-urlencoded",
      Accept: "text/html",
    },
    body: `q=${encodeURIComponent(query)}`,
  });

  if (!res.ok) return [];

  const html = await res.text();
  const results = [];

  // Split HTML by individual result blocks
  const blocks = html.split(/class="result\s+results_links/);

  for (let i = 1; i < blocks.length && results.length < 5; i++) {
    const block = blocks[i];

    // Extract title + URL from result__a
    const linkMatch = block.match(/class="result__a"[^>]*href="([^"]*)"[^>]*>([\s\S]*?)<\/a>/i);
    if (!linkMatch) continue;

    // Extract snippet from result__snippet
    const snippetMatch = block.match(/class="result__snippet"[^>]*>([\s\S]*?)<\/(?:a|span)/i);

    const rawUrl = linkMatch[1];
    const title = linkMatch[2].replace(/<[^>]*>/g, "").replace(/&amp;/g, "&").replace(/&#x27;/g, "'").trim();
    const snippet = snippetMatch
      ? snippetMatch[1].replace(/<[^>]*>/g, "").replace(/&amp;/g, "&").replace(/&#x27;/g, "'").trim()
      : "";

    let actualUrl = rawUrl;
    try {
      const urlObj = new URL(rawUrl, "https://duckduckgo.com");
      const uddg = urlObj.searchParams.get("uddg");
      if (uddg) actualUrl = decodeURIComponent(uddg);
    } catch {
      // keep rawUrl
    }

    if (title && !title.includes("DuckDuckGo")) {
      results.push({ title, snippet: snippet || title, url: actualUrl });
    }
  }

  return results;
}

/**
 * Strategy 3: Direct LPU website scraping for common topics
 */
async function scrapeLPUPage(query) {
  const q = query.toLowerCase();

  // Map queries to known LPU URLs
  const pageMap = [
    { keywords: ["admission", "apply", "eligibility", "entrance"], url: "https://www.lpu.in/admissions/admissions.php" },
    { keywords: ["placement", "recruit", "package", "salary", "job"], url: "https://www.lpu.in/placements/placements.php" },
    { keywords: ["fee", "cost", "tuition", "scholarship"], url: "https://www.lpu.in/programmes/programmes.php" },
    { keywords: ["hostel", "accommodation", "room", "mess"], url: "https://www.lpu.in/student-life/hostel-facilities.php" },
    { keywords: ["course", "program", "btech", "mba", "bca", "mca"], url: "https://www.lpu.in/programmes/programmes.php" },
    { keywords: ["campus", "facility", "infrastructure"], url: "https://www.lpu.in/about_lpu/about-lpu.php" },
  ];

  const matchedPages = pageMap.filter((p) =>
    p.keywords.some((kw) => q.includes(kw))
  );

  if (matchedPages.length === 0) return [];

  const results = [];

  for (const page of matchedPages.slice(0, 2)) {
    try {
      const res = await fetch(page.url, {
        headers: {
          "User-Agent":
            "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36",
        },
        signal: AbortSignal.timeout(5000),
      });

      if (!res.ok) continue;

      const html = await res.text();

      // Extract text content from the page body
      const bodyMatch = html.match(/<body[\s\S]*?>([\s\S]*?)<\/body>/i);
      if (!bodyMatch) continue;

      let text = bodyMatch[1]
        .replace(/<script[\s\S]*?<\/script>/gi, "")
        .replace(/<style[\s\S]*?<\/style>/gi, "")
        .replace(/<nav[\s\S]*?<\/nav>/gi, "")
        .replace(/<footer[\s\S]*?<\/footer>/gi, "")
        .replace(/<header[\s\S]*?<\/header>/gi, "")
        .replace(/<[^>]+>/g, " ")
        .replace(/\s+/g, " ")
        .trim();

      // Take first 500 chars of meaningful content
      text = text.substring(0, 500);

      if (text.length > 50) {
        results.push({
          title: `LPU Official - ${page.keywords[0]}`,
          snippet: text,
          url: page.url,
        });
      }
    } catch {
      // skip this page
    }
  }

  return results;
}

/**
 * Main search function — tries strategies in order until one works
 */
export async function searchWeb(query) {
  // Scope to LPU
  const lpuQuery = `${query} LPU Lovely Professional University`;

  console.log(`[Search] Searching for: "${lpuQuery}"`);

  // Strategy 1: DDG Lite
  try {
    const results = await searchDDGLite(lpuQuery);
    if (results.length > 0) {
      console.log(`[Search] DDG Lite returned ${results.length} results`);
      return results;
    }
  } catch (err) {
    console.error("[Search] DDG Lite failed:", err.message);
  }

  // Strategy 2: DDG HTML
  try {
    const results = await searchDDGHTML(lpuQuery);
    if (results.length > 0) {
      console.log(`[Search] DDG HTML returned ${results.length} results`);
      return results;
    }
  } catch (err) {
    console.error("[Search] DDG HTML failed:", err.message);
  }

  // Strategy 3: Direct LPU scrape
  try {
    const results = await scrapeLPUPage(query);
    if (results.length > 0) {
      console.log(`[Search] LPU scrape returned ${results.length} results`);
      return results;
    }
  } catch (err) {
    console.error("[Search] LPU scrape failed:", err.message);
  }

  console.log("[Search] All strategies returned no results");
  return [];
}

/**
 * Format search results into a string the AI model can use
 */
export function formatSearchResults(results) {
  if (!results || results.length === 0) {
    return "No search results found. Please answer based on your built-in knowledge about LPU.";
  }

  let formatted = "📡 **Web Search Results (live data):**\n\n";
  results.forEach((r, i) => {
    formatted += `**[${i + 1}] ${r.title}**\n${r.snippet}\nSource: ${r.url}\n\n`;
  });
  formatted +=
    "---\nUse these search results to give an accurate, up-to-date answer. Cite the source URLs when referencing specific data points.";

  return formatted;
}
