---
"@sjohansson/astro-umami": minor
"@sjohansson/astro-plausible": minor
---

Stop waiting for a slow upstream in the relay. It waited as long as the platform allowed, which kept the function running.
It now answers 502 after 10 seconds; change that with the new `timeout` option of `createRelay()`. For a relay written by
`init`, run `init` again to get this.
