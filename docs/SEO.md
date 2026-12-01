# Search engines and share previews

The app runs in the browser, but the public pages are also written as
finished HTML at build time, so search engines and link previews (Telegram,
Facebook, WhatsApp) read their text without running it.

## How it works

- **Addresses per language.** English has no prefix (`/faq`), Amharic and
  Afaan Oromoo do (`/am/faq`, `/om/faq`). On a public page the address decides
  the language; choosing another language moves to its address
  (`src/seo/UrlLocale.tsx`).
- **Head tags.** Each public page calls `usePageHead` (`src/seo/use-page-head.ts`):
  title, description, canonical address, the other languages (`hreflang`),
  Open Graph tags with the share image (`public/og-image.png`, 1200 × 630), and
  schema.org data where it fits (the FAQ as `FAQPage`).
- **Build.** `npm run build` builds the app, then a server-side build of
  `src/prerender/entry.tsx`, then `scripts/prerender.mjs`, which writes:
  - one HTML file per page and language (`faq.html`, `am/faq.html`, …) with the
    page's text, head tags and styles; the app takes over when it loads;
  - `app.html`: the app shell for every other address (the app behind sign-in,
    review and share links, verification results), marked `noindex`;
  - `sitemap.xml` and `robots.txt` (preview deploys: `Disallow: /`, no sitemap).
- **Home page.** `/`, `/am` and `/om` show the public home page
  (`src/pages/HomePage.tsx`) to people who are not signed in; signed in, `/` is
  the workspace. A remembered "signed in" flag (`src/session/signed-in-hint.ts`)
  decides what shows while the sign-in loads, so neither sees the other's page flash.
- **Template pages.** `/document-templates` lists every template by category;
  `/document-templates/<slug>` is one template (what it asks, what it contains,
  a "Create this document" button that signs in and comes back to the
  template). They are built from `src/content/templates/catalog.json`, exported
  from the backend's built-in templates. After changing templates there, run in
  system-backend `npm run export:catalog -- ../System-Frontend/src/content/templates/catalog.json`
  and commit the file. Templates made only in the admin Template Factory are in
  the app but not on these pages until then.
- **Serving.** Cloudflare Pages serves a file that exists (`/faq` → `faq.html`);
  `public/_redirects` sends every other address to `app.html`.

## Adding a public page

1. Give the page a `usePageHead(...)` call (title, description, path, locale).
2. Add its route for all three prefixes in `src/routes.tsx` (`PUBLIC_ROUTES`).
3. Add it to `PAGES` in `src/prerender/entry.tsx`, `PRERENDERED_PATHS` in
   `src/prerender/pages.ts` and `PAGE_SOURCES` in `scripts/prerender.mjs`.

## After a deploy

```sh
curl -s https://seneddesk.com/am/faq | grep -o '<h1[^<]*<[^>]*>[^<]*'   # the page's text, in Amharic
curl -s https://seneddesk.com/documents | grep robots                    # noindex
curl -s https://seneddesk.com/sitemap.xml | head
```

If `/am/faq` returns the app shell instead of the page's text, Cloudflare is
applying the `_redirects` rule before the file: report it, the pages still
work (the app draws them), but search engines lose the text.

Then add the sitemap in Google Search Console (and Bing Webmaster Tools).
