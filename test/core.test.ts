import { test } from "node:test";
import assert from "node:assert/strict";
import { parseMeta, validateMeta } from "../src/core.js";

const FULL_HTML = `<!doctype html>
<html><head>
<title>Example Page</title>
<meta name="description" content="A short example description.">
<link rel="canonical" href="https://example.com/page">
<meta property="og:title" content="Example Page">
<meta property="og:type" content="website">
<meta property="og:url" content="https://example.com/page">
<meta property="og:image" content="https://example.com/img.png">
<meta property="og:description" content="A short example description.">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="Example Page">
<meta name="twitter:description" content="A short example description.">
<meta name="twitter:image" content="https://example.com/img.png">
</head><body>Hello</body></html>`;

test("full fixture validates ok with zero errors", () => {
  const meta = parseMeta(FULL_HTML);
  assert.equal(meta.title, "Example Page");
  assert.equal(meta.description, "A short example description.");
  assert.equal(meta.canonical, "https://example.com/page");
  assert.equal(meta.og["og:title"], "Example Page");
  assert.equal(meta.og["og:image"], "https://example.com/img.png");
  assert.equal(meta.twitter["twitter:card"], "summary_large_image");
  const result = validateMeta(meta, "https://example.com/page");
  assert.equal(result.ok, true);
  assert.equal(result.errors.length, 0);
});

test("fixture missing og:image and og:type reports exactly those two errors", () => {
  const html = FULL_HTML
    .replace('<meta property="og:type" content="website">\n', "")
    .replace('<meta property="og:image" content="https://example.com/img.png">\n', "");
  const result = validateMeta(parseMeta(html));
  assert.equal(result.ok, false);
  assert.equal(result.errors.length, 2);
  assert.deepEqual(result.errors.map((e) => e.tag).sort(), ["og:image", "og:type"]);
});

test("relative og:image is an error", () => {
  const html = FULL_HTML.replace("https://example.com/img.png", "/img.png");
  const meta = parseMeta(html);
  // Only replace the og:image occurrence; twitter:image also changes in this
  // fixture, which is fine: the error under test is specifically og:image.
  const result = validateMeta(meta);
  assert.equal(result.ok, false);
  assert.ok(result.errors.some((e) => e.tag === "og:image"));
});

test("attribute-order variant (content before property) still parsed", () => {
  const html = `<html><head>
<title>T</title>
<meta content="Reordered Title" property="og:title">
<meta content="website" property="og:type">
<meta content="https://example.com/" property="og:url">
<meta content="https://example.com/i.png" property="og:image">
</head></html>`;
  const meta = parseMeta(html);
  assert.equal(meta.og["og:title"], "Reordered Title");
  assert.equal(meta.og["og:type"], "website");
  assert.equal(meta.og["og:url"], "https://example.com/");
  assert.equal(meta.og["og:image"], "https://example.com/i.png");
});

test("single-quoted attributes parsed", () => {
  const html = `<html><head>
<title>T</title>
<meta property='og:title' content='Single Quoted'>
<meta name='description' content='A single quoted description.'>
<meta name='twitter:card' content='summary'>
</head></html>`;
  const meta = parseMeta(html);
  assert.equal(meta.og["og:title"], "Single Quoted");
  assert.equal(meta.description, "A single quoted description.");
  assert.equal(meta.twitter["twitter:card"], "summary");
});

test("missing description yields a warning not an error", () => {
  const html = FULL_HTML.replace('<meta name="description" content="A short example description.">\n', "");
  const result = validateMeta(parseMeta(html));
  assert.equal(result.errors.length, 0);
  assert.equal(result.ok, true);
  assert.ok(result.warnings.some((w) => w.tag === "description"));
});

test("entity decoding: &amp; becomes &", () => {
  const html = `<html><head>
<title>Fish &amp; Chips</title>
<meta property="og:title" content="Fish &amp; Chips">
<meta name="description" content="Tom &amp; Jerry &lt;3">
</head></html>`;
  const meta = parseMeta(html);
  assert.equal(meta.title, "Fish & Chips");
  assert.equal(meta.og["og:title"], "Fish & Chips");
  assert.equal(meta.description, "Tom & Jerry <3");
});
