# @sjohansson/astro-update-notice

## 0.2.0

### Minor Changes

- f5597a8: The notice now looks right on every page without any CSS setup, including Starlight pages and sites with Tailwind 4.
  - The element brings its own styles. Before, they were missing on Starlight pages.
  - Resets, such as the one in Tailwind, no longer remove the padding and borders. Tailwind utilities on the element win
    over the default position.
  - The `--update-notice-*` properties can be set on any element around the notice, such as `:root`.

  **Breaking:** `@sjohansson/astro-update-notice/styles.css` and the `update-notice` cascade layer are gone. Remove the
  import and the layer from your CSS, and remove `styles: false` if you set it only to import the file yourself. Your own
  rules for the parts inside the notice must now be outside cascade layers.

## 0.1.0

### Minor Changes

- 554e910: First release. `<update-notice>` tells visitors with an open tab that a new version of the site is live and offers a reload. The integration writes the version of each build and checks it from open pages. With `<ClientRouter />`, the next navigation after a deploy is a full page load.
