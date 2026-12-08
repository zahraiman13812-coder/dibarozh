# Validation record — Diba Rozh 1.2.1

## 1.2.1 — Product cart quantity controls

Validated on 2026-12-06 using the installed production Next.js build and an isolated PGlite database.

- TypeScript, ESLint, all 88 existing tests, and the production build passed. Two existing source-contract assertions were updated for the shared purchase control and variant-aware product URL.
- Real Chromium interactions passed at 320, 390, and 1440 pixels: direct add from cards, minus/plus, removing the last item, keyboard focus across zero/one, separate size/color quantities, QuickView, both product-page controls, cart navigation, Back, and reload.
- The seven retail-card placements were covered: home special offers, home arrivals, shop, category, search, favorites, and related products. A product with a different size chart and a deliberately unavailable variant were included.
- Rapid DOM click bursts stopped at stock 5 and at the absolute limit of 100 with stock 150; the cart line remained intact. The UI also retained removal of an existing line when its stock fell to zero.
- Two browser tabs synchronized add, increase, decrease, and removal through the existing shared cart store. This tests ordinary storage-event synchronization, not an atomic merge of simultaneous writes from separate tabs.
- After a targeted fix and rebuild, both links on the second cart row carried that row's size/color. Opening the row selected the matching variant on the product page, and Back retained both separate cart lines.
- No page errors, unexpected API failures, or horizontal overflow were observed. Purchase buttons measured at least 44 pixels in both dimensions.
- Local environment restrictions require a writable `TMPDIR` for the two font-fixture tests. The full 88-test suite passed with `TMPDIR` pointing to a workspace temporary directory.

The focused browser checks change only their temporary database. No live account, real shop inventory, deployment, or payment was modified. Version 1.2.1 introduces no database migration or API contract change.

## Earlier 1.2.0 validation

Date: 2026-12-06. Runtime: Node.js 24.22.3. Installed Next.js: 16.4.6.

## Automated checks

| Check | Result |
| --- | --- |
| `npm run typecheck` / production TypeScript compilation | Passed |
| `npm run lint` | Passed without ESLint errors or warnings |
| `npm test` | 88 passed; 0 failed or skipped |
| `npm run build` | Production build passed, including payment and private print routes |
| `npm run test:integration` | 23 passed; 0 failed or skipped |
| `npm audit --omit=dev` | 0 known production dependency vulnerabilities reported on 2026-12-06 |

The regular suite includes behavior checks for validation, price formatting, shipping, account data, payment transitions, banner safety and theme upgrades, alongside the project's pre-existing source-contract checks. Assertions for the removed pink theme, rolling headings, old order panel and checkout-without-payment were updated to reflect the requested behavior.

## Integration environment

Tests create their own PGlite PostgreSQL engine and PostgreSQL socket server, apply every numbered migration, seed sample products and inventory, and run the compiled Next.js app. They do not use or connect to the shop's real database or read its deployment secrets. Migration replay is tested. PGlite is a development dependency, not the production database.

The 23 tests cover:

- Authentication, same-origin writes, malformed JSON, image byte verification, upload size limits, WebP persistence and retrieval.
- Page-scoped content, social URL validation, banner order/edit/remove/empty-list persistence, legacy banner and theme migration, and public phone removal even when the address is published.
- Authoritative server prices, coupon and shipping amounts, idempotent order creation, inventory rollback and cancellation.
- Administrator-only synthetic customer creation; customer ownership of payment reads and writes; blocked fulfillment of unpaid test orders.
- Successful, failed and cancelled payment simulation; repeated outcomes; conflicting outcomes; expired reservations; no card field persistence.
- A concurrent success-versus-admin-cancellation request pair and its final inventory state; cleanup of delivered test orders while delivered real orders remain protected.
- Exclusion of test orders from revenue while retaining legacy order-report behavior.
- Private invoice/label authorization, single and bulk print documents, snapshotted prices and names, one label per purchased unit, and invalid or excessive selections.
- Moderated reviews, wholesale requests, actual HTTP 404 responses, private noindex metadata, sitemap, product structured data and invalidation of previous admin sessions after password changes.

These checks establish covered application behavior, including the concurrent request pair. They are not a production-scale load or penetration test; PGlite uses a connection multiplexer around one PostgreSQL engine.

## Browser and print checks

Headless Chromium and Playwright run with normal browser same-origin security, an isolated database and the production build. The packaged browser's `--disable-web-security` option is explicitly excluded. For the final browser checkout regression, an external test-only preload limits the PostgreSQL client pool to one connection: PGlite's socket multiplexer otherwise produced unnamed-statement/protocol errors under concurrent page prefetching. This harness adjustment does not change delivered production code. The separate HTTP request-race tests use the application's regular pool settings.

Checked home, shop, product, contact and admin login at **320, 390, 768 and 1440 CSS pixels**: one H1, no heading animations, no document horizontal overflow and no page errors. Verified desktop/mobile hero image selection, exact social-box colors, absence of public telephone links, the single histogram/range track and keyboard-operable lower handle.

The mobile admin browser flow signs in through the real login form, adds and saves a banner with a separate mobile/desktop image field, verifies API persistence, opens two orders, selects both and prints their invoices and product labels. Print preview produced two invoice documents and three labels for the purchased quantities. Browser PDF output was generated and visually inspected for A4 invoices and labels; no physical printer was used.

The checkout browser flow starts from the administrator's test-shopping button, uses the synthetic customer without OTP service credentials, adds a product, reaches checkout with prefilled test recipient data, applies a coupon and uses the simulated gateway. The successful scenario creates the expected 2,333,000 toman order, with no card inputs. The full flow continues through a failed second payment, restores its cart, immediately returns to checkout without artificial navigation delays, creates a new order, cancels it, and cancels the first successful test order from the administrator panel. Inventory returns to its initial quantity, including cancellation after a delivered test status. The browser also verifies that returning to a cached admin page after logout shows the login screen and removes private order cards. A stale cart persistence bug found during this flow was fixed by sharing one cart store and writing only during explicit cart actions.

No live deployment, production database mutation, real payment settlement, physical printing, SMS or email delivery was performed. The test gateway is deliberately simulated. Public production operation with a real payment provider requires a separate integration.

## Reproduction

Use Node.js 22.18+ and `npm ci`. Run the following in the project directory:

```bash
npm run typecheck
npm run lint
npm test
npm run build
npm run test:integration
npm audit --omit=dev
```

Integration tests require a completed production build. On a constrained environment with an unwritable temporary directory, point `TMPDIR` at a writable workspace directory. Ordinary local machines can use their normal temporary directory.

Deployment and Git commands are documented in `docs/UPDATE-FA.md`. The project excludes local environment secrets, installed dependencies and build output from its delivery ZIP.
