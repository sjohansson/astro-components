/**
 * Default styles for <update-notice>. The element brings them, so they reach every page that registers it, whoever
 * renders the page. Three choices make them hold next to any other CSS, without a layer order in the site:
 *
 * - The position sits in `components`, a layer that Tailwind ranks above its reset and below its utilities. Utilities
 *   on the element win. Without Tailwind the layer comes last, and unlayered rules of the site win.
 * - The content is unlayered and starts from `all: revert`, so resets and bare `button` or `p` rules do not reach it,
 *   layered or not. That drops the effect of `hidden` too, which has to be put back. `:where()` keeps it at the weight of one tag, so a class of the site wins.
 * - The custom properties are only read, never set, so a site can set them anywhere, also on `:root`.
 *
 * The closed notice is out of sight, but not `display: none`, which would hide the status from screen readers.
 */
export const UPDATE_NOTICE_STYLES = `
@layer components {
  update-notice {
    position: fixed;
    right: var(--update-notice-offset, 1rem);
    bottom: var(--update-notice-offset, 1rem);
    z-index: var(--update-notice-z-index, 1000);
    max-width: calc(100vw - 2 * var(--update-notice-offset, 1rem));
  }
  @media print {
    update-notice {
      display: none;
    }
  }
}
update-notice :where(*) {
  all: revert;
  box-sizing: border-box;
}
update-notice :where([hidden]) {
  display: none;
}
update-notice :where(.update-notice) {
  display: flex;
  gap: 0.75rem;
  align-items: center;
  padding: 0.625rem 0.875rem;
  font-size: 0.875rem;
  line-height: 1.4;
  color: var(--update-notice-color, #f9fafb);
  background: var(--update-notice-background, #1f2937);
  border: var(--update-notice-border, 1px solid #4b5563);
  border-radius: var(--update-notice-radius, 0.5rem);
  box-shadow: 0 4px 16px rgb(0 0 0 / 25%);
}
update-notice:not([open]) :where(.update-notice) {
  position: absolute;
  right: 0;
  bottom: 0;
  width: 1px;
  height: 1px;
  padding: 0;
  overflow: hidden;
  clip-path: inset(50%);
  border: 0;
}
update-notice :where(.update-notice__message) {
  margin: 0;
}
update-notice :where(button) {
  flex: none;
  min-width: 1.75rem;
  min-height: 1.75rem;
  padding: 0.125rem 0.5rem;
  font: inherit;
  color: inherit;
  cursor: pointer;
  background: none;
  border: 1px solid transparent;
  border-radius: calc(var(--update-notice-radius, 0.5rem) / 2);
}
update-notice :where(.update-notice__reload) {
  font-weight: 600;
  border-color: currentColor;
}
update-notice :where(button:focus-visible) {
  outline: 2px solid currentColor;
  outline-offset: 2px;
}
`;
