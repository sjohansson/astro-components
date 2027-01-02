# @sjohansson/astro-votes

## 0.2.1

### Patch Changes

- 7f04f48: Fix the default colors of a pressed vote button, whose icon and count had the same color as the background. The default
  of `--votes-accent` is now `CanvasText`. Sites that set both `--votes-accent` and `--votes-accent-fg` see no change.
- ff61dc2: The integration now adds its styles to pages that other integrations inject, such as every Starlight page, where the
  buttons had none. Starlight's spacing for text no longer moves the buttons out of line.

## 0.2.0

### Minor Changes

- 2a6e941: Bundle the vote button styles at build time. They were added by JavaScript, so buttons rendered with `voteButtonsHTML()`
  showed up unstyled, with their hidden labels visible, until the script ran, and stayed that way under a Content Security
  Policy without inline styles. Set the new `styles: false` integration option to bring your own, or call
  `registerVoteButtons({ injectStyles: false })` without the integration.

### Patch Changes

- a28fcd0: Take the SSR-safe element base and the HTML escaping from one shared source instead of a copy in each package. They are still bundled into each package, so nothing changes for sites that use them.
- 8810458: Retry failed requests in `astro-votes-sync`. One rate limit, server error or dropped connection made the whole sync fail.
  It now tries up to five times with growing pauses, and waits as long as a `Retry-After` header asks for, up to a minute.

## 0.1.5

### Patch Changes

- c4eee30: `astro-votes-sync` now refuses an `--out` path outside the current folder, and sorts items with an explicit compare function.

## 0.1.4

### Patch Changes

- de2e527: - `voteButtonsHTML()` escapes the `up` and `down` counts. A JavaScript caller that passed a string could otherwise inject markup.
  - The sync step trims trailing slashes from the Umami API URL without a regular expression, which took quadratic time on a URL ending in a long run of slashes.

## 0.1.3

### Patch Changes

- 2dadfdf: Split the `astro-votes-sync` CLI into an importable `cli` module and a `bin` entry, the same layout as astro-umami and astro-plausible. The command and its options are unchanged.

## 0.1.2

### Patch Changes

- 2fa4788: Add `voteRelayRule()`, the event rule for the `@sjohansson/astro-umami` and `@sjohansson/astro-plausible` relays.

## 0.1.1

### Patch Changes

- d2b5bfa: Fix `astro-votes-sync` against Umami Cloud. It now sends the API key in the `x-umami-api-key` header Umami Cloud
  expects instead of as a bearer token, so requests to `api.umami.is` no longer fail with 401. Self-hosted instances
  still get `Authorization: Bearer`.

## 0.1.0

### Minor Changes

- d3ffc52: Add `@sjohansson/astro-votes`: like and dislike buttons for static Astro sites. Votes go to Umami (or any analytics
  tool) as events, `astro-votes-sync` writes the totals to a JSON file in CI, and the site shows them at build time.
