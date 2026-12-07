export interface ParsedMeta {
  title: string | null;
  description: string | null;
  canonical: string | null;
  og: Record<string, string>;
  twitter: Record<string, string>;
}

export interface Issue {
  tag: string;
  message: string;
}

export interface ValidationResult {
  errors: Issue[];
  warnings: Issue[];
  ok: boolean;
}

export interface CheckResult {
  url: string;
  meta: ParsedMeta;
  errors: Issue[];
  warnings: Issue[];
  ok: boolean;
}

export function decodeEntities(value: string): string {
  return value
    .replace(/&#x([0-9a-fA-F]+);/g, (_, hex: string) => String.fromCodePoint(parseInt(hex, 16)))
    .replace(/&#(\d+);/g, (_, dec: string) => String.fromCodePoint(parseInt(dec, 10)))
    .replace(/&quot;/gi, '"')
    .replace(/&apos;/gi, "'")
    .replace(/&#39;/g, "'")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&amp;/gi, "&");
}

function getAttr(tag: string, name: string): string | null {
  const re = new RegExp(`\\b${name}\\s*=\\s*(?:"([^"]*)"|'([^']*)'|([^\\s>]+))`, "i");
  const m = tag.match(re);
  if (!m) return null;
  const raw = m[1] ?? m[2] ?? m[3] ?? "";
  return decodeEntities(raw.trim());
}

export function parseMeta(html: string): ParsedMeta {
  const og: Record<string, string> = {};
  const twitter: Record<string, string> = {};
  let description: string | null = null;
  let canonical: string | null = null;

  let title: string | null = null;
  const titleMatch = html.match(/<title\b[^>]*>([\s\S]*?)<\/title>/i);
  if (titleMatch) {
    const cleaned = titleMatch[1].replace(/<[^>]*>/g, "").trim();
    title = cleaned ? decodeEntities(cleaned) : null;
  }

  const metaTags = html.match(/<meta\b[^>]*>/gi) ?? [];
  for (const tag of metaTags) {
    const content = getAttr(tag, "content");
    if (content === null) continue;
    const property = getAttr(tag, "property");
    const name = getAttr(tag, "name");
    if (property && property.toLowerCase().startsWith("og:")) {
      og[property.toLowerCase()] = content;
    } else if (name && name.toLowerCase().startsWith("twitter:")) {
      twitter[name.toLowerCase()] = content;
    } else if (name && name.toLowerCase() === "description") {
      description = content;
    }
  }

  const linkTags = html.match(/<link\b[^>]*>/gi) ?? [];
  for (const tag of linkTags) {
    const rel = getAttr(tag, "rel");
    if (rel && rel.toLowerCase() === "canonical") {
      const href = getAttr(tag, "href");
      if (href) canonical = href;
    }
  }

  return { title, description, canonical, og, twitter };
}

export function validateMeta(meta: ParsedMeta, _pageUrl?: string): ValidationResult {
  const errors: Issue[] = [];
  const warnings: Issue[] = [];

  for (const tag of ["og:title", "og:type", "og:url", "og:image"] as const) {
    if (!meta.og[tag]) {
      errors.push({ tag, message: `Missing ${tag}` });
    }
  }

  const ogImage = meta.og["og:image"];
  if (ogImage && !/^https?:\/\//i.test(ogImage)) {
    errors.push({ tag: "og:image", message: `og:image is not an absolute http(s) URL: ${ogImage}` });
  }

  if (!meta.description) {
    warnings.push({ tag: "description", message: "Missing meta description" });
  }
  if (!meta.og["og:description"]) {
    warnings.push({ tag: "og:description", message: "Missing og:description" });
  }
  if (meta.title && meta.title.length > 60) {
    warnings.push({ tag: "title", message: `Title is ${meta.title.length} characters (over 60)` });
  }
  if (meta.description && meta.description.length > 160) {
    warnings.push({ tag: "description", message: `Description is ${meta.description.length} characters (over 160)` });
  }
  if (!meta.twitter["twitter:card"]) {
    warnings.push({ tag: "twitter:card", message: "Missing twitter:card" });
  }
  if (!meta.twitter["twitter:title"]) {
    warnings.push({ tag: "twitter:title", message: "Missing twitter:title" });
  }

  return { errors, warnings, ok: errors.length === 0 };
}

export async function checkUrl(url: string): Promise<CheckResult> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 15000);
  try {
    const res = await fetch(url, {
      signal: controller.signal,
      headers: {
        "user-agent": "og-check/1.0.0 (+https://github.com/CloudCorpRecords/og-check)",
        accept: "text/html,application/xhtml+xml",
      },
      redirect: "follow",
    });
    if (!res.ok) {
      throw new Error(`HTTP ${res.status} ${res.statusText} for ${url}`);
    }
    const html = await res.text();
    const meta = parseMeta(html);
    const validation = validateMeta(meta, url);
    return { url, meta, errors: validation.errors, warnings: validation.warnings, ok: validation.ok };
  } finally {
    clearTimeout(timer);
  }
}

export function formatReport(result: { url?: string; meta: ParsedMeta; errors: Issue[]; warnings: Issue[]; ok: boolean }, source: string): string {
  const lines: string[] = [];
  const { meta } = result;
  lines.push(`og-check: ${source}`);
  lines.push("");
  lines.push("Found:");
  const found: Array<[string, string | null | undefined]> = [
    ["title", meta.title],
    ["description", meta.description],
    ["canonical", meta.canonical],
    ["og:title", meta.og["og:title"]],
    ["og:type", meta.og["og:type"]],
    ["og:url", meta.og["og:url"]],
    ["og:image", meta.og["og:image"]],
    ["og:description", meta.og["og:description"]],
    ["twitter:card", meta.twitter["twitter:card"]],
    ["twitter:title", meta.twitter["twitter:title"]],
    ["twitter:description", meta.twitter["twitter:description"]],
    ["twitter:image", meta.twitter["twitter:image"]],
  ];
  for (const [tag, value] of found) {
    if (value) lines.push(`  ${tag}: ${value}`);
  }
  const ogCount = Object.keys(meta.og).length;
  const twCount = Object.keys(meta.twitter).length;
  if (ogCount > 0) lines.push(`  og:* tags: ${ogCount}`);
  if (twCount > 0) lines.push(`  twitter:* tags: ${twCount}`);
  lines.push("");
  if (result.errors.length > 0) {
    lines.push("ERRORS:");
    for (const e of result.errors) lines.push(`  ${e.tag}: ${e.message}`);
  } else {
    lines.push("ERRORS: none");
  }
  lines.push("");
  if (result.warnings.length > 0) {
    lines.push("WARNINGS:");
    for (const w of result.warnings) lines.push(`  ${w.tag}: ${w.message}`);
  } else {
    lines.push("WARNINGS: none");
  }
  lines.push("");
  const previewTitle = meta.og["og:title"] ?? meta.title ?? "(no title)";
  const previewDesc = meta.og["og:description"] ?? meta.description ?? "(no description)";
  lines.push(`Preview: ${previewTitle} \u2014 ${previewDesc}`);
  return lines.join("\n");
}
