# Starlight and Tailwind Example

The components in a Starlight site with Tailwind 4, and `<update-notice>` on a page with Tailwind only. Neither needs any
CSS for them.

- [src/components/SkipLink.astro](./src/components/SkipLink.astro) adds the element to every Starlight page.
- [src/components/Footer.astro](./src/components/Footer.astro) adds `<vote-buttons>` and `<version-note>` to the footer of
  every Starlight page.
- [src/content/docs/index.mdx](./src/content/docs/index.mdx) has a diagram and vote buttons between the text.
- [src/pages/tailwind.astro](./src/pages/tailwind.astro) places and colors it with utilities.

The notice opens after a deploy. To look at it, add `open` to the element.
