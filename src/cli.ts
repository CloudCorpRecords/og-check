#!/usr/bin/env node
import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { checkUrl, formatReport, parseMeta, validateMeta } from "./core.js";

const VERSION = "1.0.0";

function usage(): string {
  return [
    `og-check ${VERSION}`,
    "",
    "Audit a page's Open Graph and Twitter card tags before you share the link.",
    "",
    "Usage:",
    "  og-check <url-or-file> [--json]",
    "",
    "Options:",
    "  --json     Print the full report as JSON (for agents and CI).",
    "  --version  Print the version.",
    "  --help     Print this help.",
    "",
    "Exit codes: 0 = no errors (warnings allowed), 1 = errors found, 2 = usage or fetch error.",
  ].join("\n");
}

async function main(argv: string[]): Promise<number> {
  const args = argv.slice(2);
  if (args.includes("--version") || args.includes("-v")) {
    console.log(VERSION);
    return 0;
  }
  if (args.includes("--help") || args.includes("-h")) {
    console.log(usage());
    return 0;
  }
  const positional = args.filter((a) => !a.startsWith("-"));
  const unknown = args.filter((a) => a.startsWith("-") && a !== "--json");
  if (unknown.length > 0 || positional.length !== 1) {
    console.error(usage());
    return 2;
  }
  const target = positional[0];
  const asJson = args.includes("--json");

  try {
    if (existsSync(target)) {
      const filePath = resolve(target);
      const html = readFileSync(filePath, "utf8");
      const meta = parseMeta(html);
      const validation = validateMeta(meta);
      const result = { url: filePath, meta, ...validation };
      if (asJson) {
        console.log(JSON.stringify(result, null, 2));
      } else {
        console.log(formatReport(result, filePath));
      }
      return validation.ok ? 0 : 1;
    }
    if (!/^https?:\/\//i.test(target)) {
      console.error(`not a URL or an existing file: ${target}`);
      return 2;
    }
    const result = await checkUrl(target);
    if (asJson) {
      console.log(JSON.stringify(result, null, 2));
    } else {
      console.log(formatReport(result, target));
    }
    return result.ok ? 0 : 1;
  } catch (err) {
    console.error(`og-check: ${(err as Error).message}`);
    return 2;
  }
}

main(process.argv).then((code) => process.exit(code));
