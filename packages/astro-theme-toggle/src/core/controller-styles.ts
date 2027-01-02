/** Default styles of <theme-controller>. */
export const CONTROLLER_STYLES = `
theme-controller {
  display: inline-flex;
}
.theme-controller-inner {
  position: relative;
  display: inline-flex;
}
.theme-trigger {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: var(--theme-trigger-size, 2.5rem);
  height: var(--theme-trigger-size, 2.5rem);
  padding: 0;
  border: 1px solid var(--theme-border-default, #dee2e6);
  border-radius: 0.5rem;
  background: var(--theme-bg-primary, #ffffff);
  color: var(--theme-fg-primary, #212529);
  cursor: pointer;
  transition: background 0.2s, border-color 0.2s, box-shadow 0.2s;
  z-index: 2;
  position: relative;
}
.theme-trigger:hover {
  background: var(--theme-bg-secondary, #f8f9fa);
  border-color: var(--theme-border-hover, #adb5bd);
}
.theme-trigger:focus-visible {
  outline: 2px solid var(--theme-border-focus, #0d6efd);
  outline-offset: 2px;
}
.trigger-icon {
  display: none;
  flex-shrink: 0;
  line-height: 0;
}
.trigger-icon svg {
  /*
  Scale the icon with the trigger instead of leaning on the SVG's intrinsic
  20px attributes, so consumers who resize the trigger keep a centred,
  proportional icon. Defaults to half the trigger (1.25rem / 20px at the
  2.5rem default — unchanged). --theme-trigger-icon-size overrides the icon
  size independently of the trigger.
  */
  width: var(--theme-trigger-icon-size, calc(var(--theme-trigger-size, 2.5rem) * 0.5));
  height: var(--theme-trigger-icon-size, calc(var(--theme-trigger-size, 2.5rem) * 0.5));
}
.theme-panel {
  display: flex;
  flex-direction: column;
  gap: 0.25rem;
  position: absolute;
  z-index: 1;
  opacity: 0;
  visibility: hidden;
  transition: opacity 0.2s ease, visibility 0.2s ease, transform 0.2s ease;
  background: var(--theme-bg-primary, #ffffff);
  border: 1px solid var(--theme-border-default, #dee2e6);
  border-radius: 0.5rem;
  padding: 0.375rem;
  box-shadow: 0 4px 12px rgba(0,0,0,0.08), 0 2px 4px rgba(0,0,0,0.04);
  width: max-content;
  max-width: calc(100vw - 1rem);
  align-items: stretch;
}
.theme-panel.open {
  opacity: 1;
  visibility: visible;
  /* Visible at once, or the option could not take focus on opening. */
  transition: opacity 0.2s ease, transform 0.2s ease;
}
/* Vertical expand: end = below trigger, start = above trigger */
[data-direction="vertical"][data-side="end"] .theme-panel {
  top: calc(100% + 0.375rem);
  right: 0;
  transform: translateY(-0.5rem);
}
[data-direction="vertical"][data-side="end"] .theme-panel.open {
  transform: translateY(0);
}
[data-direction="vertical"][data-side="start"] .theme-panel {
  bottom: calc(100% + 0.375rem);
  right: 0;
  transform: translateY(0.5rem);
}
[data-direction="vertical"][data-side="start"] .theme-panel.open {
  transform: translateY(0);
}
[data-direction="vertical"][data-align="start"] .theme-panel {
  right: auto;
  left: 0;
}
/* Horizontal expand: end = right of trigger, start = left of trigger */
[data-direction="horizontal"][data-side="end"] .theme-panel {
  top: 50%;
  left: calc(100% + 0.375rem);
  transform: translateY(-50%) translateX(-0.5rem);
}
[data-direction="horizontal"][data-side="end"] .theme-panel.open {
  transform: translateY(-50%) translateX(0);
}
[data-direction="horizontal"][data-side="start"] .theme-panel {
  top: 50%;
  right: calc(100% + 0.375rem);
  transform: translateY(-50%) translateX(0.5rem);
}
[data-direction="horizontal"][data-side="start"] .theme-panel.open {
  transform: translateY(-50%) translateX(0);
}
/* Arrangement of family/mode sections inside the panel */
[data-sections-direction="vertical"] .theme-panel {
  flex-direction: column;
}
[data-sections-direction="horizontal"] .theme-panel {
  flex-direction: row;
  align-items: stretch;
}
.panel-section {
  display: flex;
  flex-direction: column;
  gap: 0.25rem;
  min-width: 0;
}
[data-sections-direction="horizontal"] .panel-section {
  flex: 0 1 auto;
}
.section-label {
  font-size: 0.625rem;
  font-weight: 600;
  text-transform: uppercase;
  letter-spacing: 0.05em;
  color: var(--theme-fg-tertiary, #6c757d);
  padding: 0 0.25rem;
}
.section-options {
  display: flex;
  gap: 0.25rem;
}
/* Option flow follows expand-direction */
[data-direction="vertical"] .section-options {
  flex-direction: column;
  align-items: stretch;
}
[data-direction="horizontal"] .section-options {
  flex-direction: row;
  align-items: stretch;
}
/* In simple (single-family) mode, buttons sit directly under .theme-panel */
[data-direction="vertical"] .theme-panel > .theme-option-btn {
  align-self: stretch;
}
.panel-divider {
  background: var(--theme-border-default, #dee2e6);
  flex-shrink: 0;
}
[data-sections-direction="vertical"] .panel-divider {
  height: 1px;
  width: auto;
  margin: 0.125rem 0;
}
[data-sections-direction="horizontal"] .panel-divider {
  width: 1px;
  height: auto;
  margin: 0 0.125rem;
  align-self: stretch;
}
.theme-option-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 0.375rem;
  min-width: 2.25rem;
  min-height: 2.25rem;
  padding: 0.25rem 0.375rem;
  border: 1px solid transparent;
  border-radius: 0.375rem;
  background: transparent;
  color: var(--theme-fg-primary, #212529);
  cursor: pointer;
  transition: background 0.15s, border-color 0.15s, color 0.15s;
  flex-shrink: 0;
}
/* Without labels keep the original compact square shape */
.theme-controller-inner:not([data-show-labels]) .theme-option-btn {
  width: 2.25rem;
  height: 2.25rem;
  padding: 0;
}
/* With labels, let buttons grow to fit text content */
[data-show-labels] .theme-option-btn {
  width: auto;
  height: auto;
}
/* Label position relative to icon */
[data-show-labels][data-label-position="below"] .theme-option-btn {
  flex-direction: column;
  gap: 0.25rem;
  padding: 0.375rem 0.5rem;
}
[data-show-labels][data-label-position="above"] .theme-option-btn {
  flex-direction: column-reverse;
  gap: 0.25rem;
  padding: 0.375rem 0.5rem;
}
[data-show-labels][data-label-position="right"] .theme-option-btn {
  flex-direction: row;
  justify-content: flex-start;
  padding: 0.375rem 0.625rem;
}
[data-show-labels][data-label-position="left"] .theme-option-btn {
  flex-direction: row-reverse;
  justify-content: flex-start;
  padding: 0.375rem 0.625rem;
}
.theme-option-btn:hover {
  background: var(--theme-bg-secondary, #f8f9fa);
  border-color: var(--theme-border-default, #dee2e6);
}
.theme-option-btn:focus-visible {
  outline: 2px solid var(--theme-border-focus, #0d6efd);
  outline-offset: 1px;
}
.theme-option-btn.active {
  background: var(--theme-interactive-default, #0d6efd);
  color: #ffffff;
  border-color: var(--theme-interactive-default, #0d6efd);
}
.theme-option-btn.active:hover {
  background: var(--theme-interactive-hover, #0b5ed7);
  border-color: var(--theme-interactive-hover, #0b5ed7);
}
.option-icon {
  flex-shrink: 0;
}
.option-label {
  font-size: var(--theme-controller-label-font-size, 0.75rem);
  font-family: var(--theme-controller-label-font-family, inherit);
  font-weight: var(--theme-controller-label-font-weight, 500);
  color: var(--theme-controller-label-color, inherit);
  letter-spacing: var(--theme-controller-label-letter-spacing, normal);
  line-height: var(--theme-controller-label-line-height, 1.2);
  white-space: nowrap;
}
.option-swatch {
  width: 1rem;
  height: 1rem;
  border-radius: 50%;
  border: 1.5px solid var(--theme-border-default, #dee2e6);
  flex-shrink: 0;
}
.family-btn.active .option-swatch {
  border-color: #ffffff;
}
`;
