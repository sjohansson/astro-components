---
"@sjohansson/astro-update-notice": minor
---

The notice now looks right on every page without any CSS setup, including Starlight pages and sites with Tailwind 4.

- The element brings its own styles. Before, they were missing on Starlight pages.
- Resets, such as the one in Tailwind, no longer remove the padding and borders. Tailwind utilities on the element win
  over the default position.
- The `--update-notice-*` properties can be set on any element around the notice, such as `:root`.

**Breaking:** `@sjohansson/astro-update-notice/styles.css` and the `update-notice` cascade layer are gone. Remove the
import and the layer from your CSS, and remove `styles: false` if you set it only to import the file yourself. Your own
rules for the parts inside the notice must now be outside cascade layers.
