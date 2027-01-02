# Starlight and Tailwind Example

`<update-notice>` in a Starlight site with Tailwind 4, and on a page with Tailwind only. Neither needs any CSS for it.

- [src/components/SkipLink.astro](./src/components/SkipLink.astro) adds the element to every Starlight page.
- [src/components/Footer.astro](./src/components/Footer.astro) adds `<version-note>` to the footer of every Starlight page.
- [src/pages/tailwind.astro](./src/pages/tailwind.astro) places and colors it with utilities.

The notice opens after a deploy. To look at it, add `open` to the element.
