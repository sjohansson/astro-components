---
"@sjohansson/astro-theme-toggle": patch
---

`<theme-controller>` and `<theme-preview>` render once when they load, instead of once more for every attribute on the tag. Changing an attribute while the controller's panel is open no longer closes it on screen while the element thinks it is still open, which made the next click on the button do nothing. Focus stays where it was.
