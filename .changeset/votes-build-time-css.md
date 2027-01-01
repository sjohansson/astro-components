---
"@sjohansson/astro-votes": minor
---

Bundle the vote button styles at build time. They were added by JavaScript, so buttons rendered with `voteButtonsHTML()`
showed up unstyled, with their hidden labels visible, until the script ran, and stayed that way under a Content Security
Policy without inline styles. Set the new `styles: false` integration option to bring your own, or call
`registerVoteButtons({ injectStyles: false })` without the integration.
