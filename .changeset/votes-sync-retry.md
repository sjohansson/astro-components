---
"@sjohansson/astro-votes": patch
---

Retry failed requests in `astro-votes-sync`. One rate limit, server error or dropped connection made the whole sync fail.
It now tries up to five times with growing pauses, and waits as long as a `Retry-After` header asks for, up to a minute.
