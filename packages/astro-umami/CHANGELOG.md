# @sjohansson/astro-umami

## 0.2.0

### Minor Changes

- cafa828: Add the tracker settings that were missing, so every `data-*` attribute of the Umami script has an option: `autoPageview`, `distinctId`, `salt`, `saltRotation`, `performance`, `errors`, `release`, `environment`, `fetchCredentials`, and `beforeSend` as the name of a function on `window` (which makes the hook usable from the integration). The `Umami` type gains `getSession()` and `captureException()`.

## 0.1.5

### Patch Changes

- 69518b5: Update the bundled Umami tracker to upstream as of 2026-12-19.

## 0.1.4

### Patch Changes

- d852173: Update the bundled Umami tracker to upstream as of 2026-11-28.

## 0.1.3

### Patch Changes

- 4ccef1b: Update the bundled Umami tracker to upstream as of 2026-11-21.

## 0.1.2

### Patch Changes

- d41d681: Update the bundled Umami tracker to upstream as of 2026-11-08.

## 0.1.1

### Patch Changes

- d1e5e15: Update the bundled Umami tracker to upstream as of 2026-11-05.

## 0.1.0

### Minor Changes

- 2fa4788: First release. Bundles the Umami tracker into the site, relays events through `/api/send` on your own domain, and ships `astro-umami init` to write the relay for Azure Static Web Apps.
