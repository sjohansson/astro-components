# Astro Plausible

First-party [Plausible](https://plausible.io) analytics for Astro sites.

- The official Plausible tracker (the `@plausible-analytics/tracker` package) is bundled into your site's own
  JavaScript. There is no third-party script tag for a blocker to recognise.
- Events go to `/api/event` on your own domain. A small relay there forwards them to Plausible with the visitor's
  IP and user agent. Plausible drops events that arrive without a real visitor IP, so the relay is not optional.
- `astro-plausible init` writes that relay for Azure Static Web Apps. On other hosts it is a few lines around
  `createRelay()`.

## Installation

```bash
pnpm add @sjohansson/astro-plausible
```

## Usage

### 1. Add the integration

```js
// astro.config.mjs
import { defineConfig } from "astro/config";
import plausible from "@sjohansson/astro-plausible/integration";

export default defineConfig({
  integrations: [plausible({ domain: "example.com" })],
});
```

It adds one script to every page that starts the tracker. Apart from `enabled`, the options are those of the
[tracker's `init()`](https://www.npmjs.com/package/@plausible-analytics/tracker), and every one of them is here:

| Option                 | Default        | Notes                                                                      |
| ---------------------- | -------------- | -------------------------------------------------------------------------- |
| `domain`               |                | Required. The site domain as entered in Plausible.                         |
| `endpoint`             | `"/api/event"` | Where events go. Set `https://plausible.io/api/event` to skip the relay.   |
| `enabled`              |                | Defaults to on for `astro build` and off for `astro dev`.                  |
| `autoCapturePageviews` | `true`         | Send a pageview on load and on history navigation.                         |
| `hashBasedRouting`     | `false`        | Track `#` paths as separate pages.                                         |
| `outboundLinks`        | `false`        | Track clicks on links to other sites.                                      |
| `fileDownloads`        | `false`        | `true` for Plausible's default file types, or `{ fileExtensions: [...] }`. |
| `formSubmissions`      | `false`        | Track form submissions.                                                    |
| `captureOnLocalhost`   | `false`        | Also track on localhost.                                                   |
| `logging`              | `true`         | Log ignored events to the console.                                         |
| `customProperties`     |                | Properties added to every event, or a function name. See [Hooks](#hooks).  |
| `transformRequest`     |                | Name of a function to call before each event. See [Hooks](#hooks).         |
| `bindToWindow`         | `true`         | Expose `window.plausible`. Plausible's installation check looks for it.    |

`fileExtensions` replaces Plausible's list. To add to it, spread `DEFAULT_FILE_TYPES`:

```js
import { DEFAULT_FILE_TYPES } from "@sjohansson/astro-plausible";

plausible({ domain: "example.com", fileDownloads: { fileExtensions: [...DEFAULT_FILE_TYPES, "epub"] } });
```

### 2. Add the relay

#### Azure Static Web Apps

```bash
pnpm exec astro-plausible init --domain example.com
```

This writes `api/event/index.mjs` and `api/event/function.json`, plus `api/host.json` and `api/package.json` when
they are missing. The function is one file with no imports, so the `api/` folder has no dependencies and the deploy
can skip the API build. Commit the files. Re-run the command after upgrading the package; it rewrites the function
and leaves the other files alone.

Deploy settings:

```json
// public/staticwebapp.config.json
{ "platform": { "apiRuntime": "node:22" } }
```

```yaml
# The deploy step
- uses: Azure/static-web-apps-deploy@v1
  with:
    app_location: "dist"
    api_location: "api"
    skip_app_build: true
    skip_api_build: true
```

CLI options:

```text
--target <name>      Hosting target. "swa" is the only one today.
--domain <domain>    Site domain as entered in Plausible (or PLAUSIBLE_DOMAIN). Repeat it for several sites.
--upstream <url>     Plausible host, default https://plausible.io. Self-hosted: https://plausible.example.com
--dir <path>         API folder, default "api"
--rule <spec>        Validate a custom event: <event>:<property>=<regex>. Repeatable.
--max-body <bytes>   Reject bodies larger than this, default 16384
--dry-run            Print the files instead of writing them
```

#### Other hosts

The relay works on the web standard `Request` and `Response`. Give it the visitor IP when the platform provides one;
otherwise it reads the usual headers (`x-azure-clientip`, `cf-connecting-ip`, `x-real-ip`, `x-forwarded-for`, and
so on). A client can send any of those headers, and the first one present wins, so on a platform that sets only
one of them, name it with `ipHeaders`.

```ts
// src/pages/api/event.ts, an Astro server endpoint
import { createRelay } from "@sjohansson/astro-plausible/relay";
import type { APIRoute } from "astro";

export const prerender = false;

const relay = createRelay({ domain: "example.com" });

export const POST: APIRoute = ({ request, clientAddress }) => relay.handle(request, { clientIp: clientAddress });
```

```ts
// functions/api/event.ts, a Cloudflare Pages function
import { createRelay } from "@sjohansson/astro-plausible/relay";

// Cloudflare sets cf-connecting-ip; any other IP header could come from the client.
const relay = createRelay({ domain: "example.com", ipHeaders: ["cf-connecting-ip"] });

export const onRequestPost = ({ request }) => relay.handle(request);
```

Relay options:

| Option          | Default                  | Notes                                                                      |
| --------------- | ------------------------ | -------------------------------------------------------------------------- |
| `domain`        |                          | Required. One domain or several. Events for other domains get a 400.       |
| `upstream`      | `"https://plausible.io"` | Events are posted to `<upstream>/api/event`.                               |
| `ipHeaders`     |                          | Headers to read the visitor IP from, in order, when none is passed in.     |
| `maxBodyLength` | `16384`                  | Largest request body accepted, in bytes.                                   |
| `events`        |                          | Validation for custom events, see below.                                   |
| `timeout`       | `10000`                  | Milliseconds to wait for Plausible before answering 502.                   |
| `onError`       |                          | Called when Plausible cannot be reached. The response is a 502 either way. |

The relay answers 405 for anything but POST, 413 for a body over the limit, 400 for anything it will not forward,
and otherwise passes Plausible's status and body through. The visitor IP goes in `X-Forwarded-For`.

### Validating custom events

If you build anything on custom events, say vote counts, the relay can make sure only well-formed ones get through.
A rule lists the properties an event may carry and a pattern for each. Events with a rule are forwarded only with
those properties, each matching its pattern. Events without a rule pass through untouched.

```ts
import { voteRelayRule } from "@sjohansson/astro-votes";

const relay = createRelay({
  domain: "example.com",
  events: {
    ...voteRelayRule(),
    signup: { plan: /^(free|pro)$/ },
  },
});
```

The same for the CLI:

```bash
pnpm exec astro-plausible init --domain example.com \
  --rule "vote:vote=^[A-Za-z0-9._/-]{1,200}:(?:up|down)(?:-undo)?$" \
  --rule "signup:plan=^(free|pro)$"
```

### Tracking events

`window.plausible("signup")` works as in any Plausible setup. The typed way is the tracker's own `track`:

```ts
import { track } from "@sjohansson/astro-plausible/client";

track("signup", { props: { plan: "pro" } });
```

Besides `props`, `track` takes `revenue`, `interactive: false` for events that should not count towards the bounce
rate, `url` to override the page URL, and a `callback`:

```ts
track("Purchase", { revenue: { amount: 15.99, currency: "USD" } });
```

Plausible's class names work too, on links, buttons and forms:

```html
<button class="plausible-event-name=signup plausible-event-plan=pro">Sign up</button>
```

To keep your own visits out of the numbers, run `localStorage.setItem("plausible_ignore", "true")` in the browser
console on your site.

### Hooks

A `transformRequest` hook gets the payload of every pageview and custom event before it is sent. It returns the
payload to send, or a falsy value to drop the event. `customProperties` can be a function too: it gets the event name
and returns the properties to add. The integration's options are written into the page as JSON, so there both take the
name of a function on `window`. Define the functions in a script that runs before the tracker starts, such as an
inline script in the head:

```js
// astro.config.mjs
plausible({ domain: "example.com", transformRequest: "plausibleTransform", customProperties: "plausibleProps" });
```

```html
<script is:inline>
  window.plausibleTransform = (payload) => (new URL(payload.u).pathname.startsWith("/admin") ? null : payload);
  window.plausibleProps = (eventName) => ({ theme: document.documentElement.dataset.theme ?? "light" });
</script>
```

A name with no function behind it is ignored with a console warning, and events are sent unchanged. The payload keys
are Plausible's: `n` is the event name, `u` the URL, `d` the domain, `r` the referrer and `p` the properties. The
tracker's own `engagement` events (scroll depth and time on page) skip `transformRequest`; they reuse the URL and
properties of the pageview they belong to, and are not sent for a pageview the hook dropped.

### Without the integration

Start the tracker yourself when you want to pass `customProperties` or `transformRequest` as a function, or control
where it runs. `startPlausible()` takes the same options as the integration, apart from `enabled`.

```ts
import { startPlausible } from "@sjohansson/astro-plausible/client";

startPlausible({
  domain: "example.com",
  transformRequest: (payload) => (payload.u.includes("/admin") ? null : payload),
});
```

The first call wins; later calls do nothing. The tracker itself allows a single `init()`.

### A path other than `/api/event`

Set `endpoint` to wherever the relay answers, for example `/stats/api/event`. Static Web Apps managed functions
always live under `/api`; a rewrite from another path to `/api/event` in `staticwebapp.config.json` may do it, but
that is untested and the Static Web Apps documentation says route rules for the API only support redirects and
roles.

### Local development

The integration leaves the tracker out of `astro dev`, and the tracker ignores localhost unless
`captureOnLocalhost` is set. To test the whole chain locally, set both and run the site through something that
serves the relay too, such as the Static Web Apps CLI.

Code that calls `track` from `@sjohansson/astro-plausible/client` needs no check for this. Until the tracker has
started, `track` logs a console warning and ignores the event; it is not sent later. `window.plausible` does not exist
until then, so call it as `window.plausible?.("signup")`.

## Keeping the tracker current

The tracker is a normal dependency on `@plausible-analytics/tracker`, so nothing is vendored. A daily workflow in the
package repository checks npm for a newer release, moves the dependency to it, runs the tests, and opens a pull
request; merging releases a patch, so Renovate or a routine upgrade brings the new tracker to your site. A fresh
install also picks up any newer release within the declared range on its own.

## License

MIT
