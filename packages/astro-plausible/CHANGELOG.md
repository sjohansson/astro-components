# @sjohansson/astro-plausible

## 0.3.0

### Minor Changes

- 8239721: Stop waiting for a slow upstream in the relay. It waited as long as the platform allowed, which kept the function running.
  It now answers 502 after 10 seconds; change that with the new `timeout` option of `createRelay()`. For a relay written by
  `init`, run `init` again to get this.

### Patch Changes

- b13cd87: Build the relay and the `init` command of both packages from shared source, so fixes reach both. No change in behavior.

## 0.2.0

### Minor Changes

- 3d4163b: Make every setting of the Plausible tracker usable from the integration: `transformRequest` and `customProperties` take the name of a function on `window`. `DEFAULT_FILE_TYPES` is exported for adding to the tracked file types, along with the `CustomPropertyValue` and `PlausibleEventRevenue` types. `plausibleConfig()` now returns `PlausibleOptions`, where these two can be names, instead of the tracker's own config type.

### Patch Changes

- f045348: `track()` no longer throws when the tracker has not started, as in `astro dev`, where the integration leaves it out. It logs a console warning, ignores the event and calls `callback` without a result. The options argument is now optional, so `track("signup")` type checks.

## 0.1.0

### Minor Changes

- 2fa4788: First release. Bundles the official Plausible tracker into the site, relays events through `/api/event` on your own domain, and ships `astro-plausible init` to write the relay for Azure Static Web Apps.
