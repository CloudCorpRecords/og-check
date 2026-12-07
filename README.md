# og-check

**You share the link, then you see the broken preview.** og-check audits a page's Open Graph and Twitter card tags before you share it: what is missing, what is broken, and what the preview will actually look like. It checks a live URL or a local HTML file, prints the errors that will hurt the preview and the warnings worth fixing, and exits with a code CI can gate on.

Zero dependencies. It never edits your files.

```bash
npx -y @reneturcios/og-check https://example.com
```

## Quickstart

```bash
# audit a live page
npx -y @reneturcios/og-check https://example.com

# audit a local HTML file instead of fetching
npx -y @reneturcios/og-check ./dist/index.html

# JSON for agents and CI
npx -y @reneturcios/og-check https://example.com --json
```

## What it checks

Errors (exit 1):

- `og:title` is present
- `og:type` is present
- `og:url` is present
- `og:image` is present
- `og:image` is an absolute http(s) URL, not a relative path

Warnings (exit stays 0):

- meta description is present
- `og:description` is present
- title is 60 characters or under
- description is 160 characters or under
- `twitter:card` is present
- `twitter:title` is present

It also parses and reports the page title, meta description, canonical link, and every `og:*` and `twitter:*` tag it finds, handling attribute order, single or double quotes, and HTML entities.

## Sample output

```
og-check: https://example.com
Found:
  title: Example Page
  description: A short example description.
  canonical: https://example.com/page
  og:title: Example Page
  og:type: website
  og:url: https://example.com/page
  og:image: https://example.com/img.png
  og:description: A short example description.
  twitter:card: summary_large_image
  twitter:title: Example Page

ERRORS: none

WARNINGS: none

Preview: Example Page - A short example description.
```

Note: the real preview line in the CLI joins the title and description with a separator character and shows the `og:` values when they exist, falling back to the plain title and description.

## Exit codes

- 0: no errors. Warnings are allowed.
- 1: one or more errors were found.
- 2: usage error or fetch error, with the message on stderr.

## Why

Social previews are generated from a handful of meta tags, and most sites break them quietly: a relative `og:image`, a missing `og:type`, a description that gets cut off mid sentence. You only notice after the link is already posted. og-check is the check you run before that, locally, in CI, or right before a launch.

## Part of a suite

- [dep-replace](https://www.npmjs.com/package/@reneturcios/dep-replace) - scan your dependencies for known lighter replacements.
- [env-doctor](https://www.npmjs.com/package/@reneturcios/env-doctor) - audit `.env` against `.env.example` and your code.
- [slopcheck](https://www.npmjs.com/package/@reneturcios/slopcheck) - check a package name for slopsquatting risk before you install it.

## License

MIT (c) Rene Turcios
