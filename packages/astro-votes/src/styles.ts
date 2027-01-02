/**
 * Default styles for `<vote-buttons>`. The integration bundles them at build time, so server-rendered buttons are
 * styled before any script runs. Without the integration the element injects them when it connects.
 *
 * The margins are set because Starlight puts one on everything in its content that follows a sibling.
 */
export const VOTE_BUTTONS_STYLES = `
:where(vote-buttons) {
  --votes-gap: 0.5rem;
  --votes-fg: currentColor;
  --votes-bg: transparent;
  --votes-border: currentColor;
  --votes-accent: CanvasText;
  --votes-accent-fg: Canvas;
  --votes-radius: 999px;
  --votes-focus: currentColor;
  display: inline-block;
}

:where(vote-buttons .vote-buttons) {
  display: inline-flex;
  gap: var(--votes-gap);
  align-items: center;
}

:where(vote-buttons .vote-buttons *) {
  margin: 0;
}

:where(vote-buttons .vote-buttons__button) {
  display: inline-flex;
  gap: 0.375rem;
  align-items: center;
  min-height: 2.25rem;
  padding: 0.25rem 0.75rem;
  font: inherit;
  color: var(--votes-fg);
  background: var(--votes-bg);
  border: 1px solid var(--votes-border);
  border-radius: var(--votes-radius);
  cursor: pointer;
}

:where(vote-buttons .vote-buttons__button[aria-pressed="true"]) {
  color: var(--votes-accent-fg);
  background: var(--votes-accent);
  border-color: var(--votes-accent);
}

:where(vote-buttons .vote-buttons__button:focus-visible) {
  outline: 2px solid var(--votes-focus);
  outline-offset: 2px;
}

:where(vote-buttons .vote-buttons__button:disabled) {
  cursor: not-allowed;
  opacity: 0.5;
}

:where(vote-buttons .vote-buttons__count) {
  font-variant-numeric: tabular-nums;
}

:where(vote-buttons .vote-buttons__label, vote-buttons .vote-buttons__status) {
  position: absolute;
  width: 1px;
  height: 1px;
  overflow: hidden;
  clip-path: inset(50%);
  white-space: nowrap;
}
`;
