import { marked, type Token } from "marked";
import { DOC_PAGES, getMarkdown } from "./content";
import { headingId, preprocessMarkdown } from "./markdown";

export type SearchEntry = {
  kind: "page" | "heading";
  label: string;
  href: string;
  /** Page title for heading entries. */
  context?: string;
};

/** Routes listed when the query is empty. */
const MAIN_PAGES = ["/", "/hardware/sensors", "/hardware/esp32", "/hardware/lorawan"];

const MAX_RESULTS = 20;

const ENTITIES: Record<string, string> = {
  amp: "&",
  lt: "<",
  gt: ">",
  quot: '"',
  apos: "'",
  nbsp: " ",
};

function decodeEntities(text: string): string {
  return text.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (match, name: string) => {
    if (name[0] === "#") {
      const code =
        name[1] === "x" || name[1] === "X"
          ? parseInt(name.slice(2), 16)
          : parseInt(name.slice(1), 10);
      return Number.isNaN(code) ? match : String.fromCodePoint(code);
    }
    return ENTITIES[name.toLowerCase()] ?? match;
  });
}

/** Readable text of inline tokens, without Markdown or HTML syntax. */
function plainText(tokens: Token[]): string {
  return tokens
    .map((token) => {
      if (token.type === "html") return "";
      if ("tokens" in token && token.tokens) return plainText(token.tokens);
      return "text" in token ? decodeEntities(String(token.text)) : "";
    })
    .join("");
}

function buildIndex(): SearchEntry[] {
  const pages: SearchEntry[] = [];
  const headings: SearchEntry[] = [];

  for (const [route, page] of Object.entries(DOC_PAGES)) {
    const source = getMarkdown(page.contentPath);
    if (!source) continue;

    pages.push({ kind: "page", label: page.title, href: route });

    for (const token of marked.lexer(preprocessMarkdown(source))) {
      if (token.type !== "heading" || (token.depth !== 2 && token.depth !== 3)) {
        continue;
      }
      const label = plainText(token.tokens ?? []).replace(/\s+/g, " ").trim();
      if (!label) continue;
      headings.push({
        kind: "heading",
        label,
        href: `${route}#${headingId(token.text)}`,
        context: page.title,
      });
    }
  }

  return [...pages, ...headings];
}

let index: SearchEntry[] | undefined;

/** Builds the index on first use and caches it. */
export function getSearchIndex(): SearchEntry[] {
  index ??= buildIndex();
  return index;
}

const WORD_CHAR = /[\p{L}\p{N}]/u;

/** True when `query` occurs in `label` at position 0 or right after a non-letter/non-digit. */
function matchesAtWordStart(label: string, query: string): boolean {
  let at = label.indexOf(query);
  while (at !== -1) {
    if (at === 0 || !WORD_CHAR.test(label[at - 1])) return true;
    at = label.indexOf(query, at + 1);
  }
  return false;
}

/**
 * Case-insensitive substring search over page titles and h2/h3 headings.
 * Pages rank before headings; within each group word-start matches rank first.
 */
export function searchDocs(query: string, limit = MAX_RESULTS): SearchEntry[] {
  const entries = getSearchIndex();
  const needle = query.trim().toLowerCase();

  if (!needle) {
    return entries
      .filter((entry) => entry.kind === "page" && MAIN_PAGES.includes(entry.href))
      .slice(0, limit);
  }

  const rank = (entry: SearchEntry, wordStart: boolean) =>
    (entry.kind === "page" ? 0 : 2) + (wordStart ? 0 : 1);

  return entries
    .map((entry, position) => {
      const label = entry.label.toLowerCase();
      if (!label.includes(needle)) return undefined;
      return { entry, position, rank: rank(entry, matchesAtWordStart(label, needle)) };
    })
    .filter((match): match is { entry: SearchEntry; position: number; rank: number } =>
      match !== undefined,
    )
    .sort((a, b) => a.rank - b.rank || a.position - b.position)
    .map((match) => match.entry)
    .slice(0, limit);
}
