/**
 * <update-notice> - tells the visitor that a newer version of the site is live, and offers a reload.
 *
 * Framework-agnostic Web Component, Light DOM. It opens when `startUpdateCheck()` finds an update. Nothing reloads
 * on its own, so nobody loses what they were typing. The `open` attribute holds the state.
 *
 * @attr {boolean} open - Shown when present.
 * @attr {string} message - Text of the notice.
 * @attr {string} reload-label - Text of the reload button.
 * @attr {string} dismiss-label - Accessible name of the dismiss button.
 */

import { escapeHtml } from "../../../shared/dom/escape-html";
import { SSRSafeHTMLElement } from "../../../shared/dom/ssr-base";
import { getAvailableUpdate, UPDATE_AVAILABLE_EVENT, type UpdateAvailableDetail } from "./check";
import { UPDATE_NOTICE_STYLES } from "./styles";

export const DEFAULT_LABELS = {
  message: "A new version of this site is available.",
  reload: "Reload",
  dismiss: "Dismiss",
} as const;

/** The update the visitor dismissed. Kept here because a view transition replaces the element. */
let dismissed: UpdateAvailableDetail | undefined;

export class UpdateNoticeElement extends SSRSafeHTMLElement {
  static get observedAttributes(): string[] {
    return ["open", "message", "reload-label", "dismiss-label"];
  }

  private readonly onUpdate = (): void => {
    this.open = true;
  };

  private readonly onClick = (event: Event): void => {
    const button = (event.target as Element | null)?.closest("button");
    if (button?.hasAttribute("data-update-reload")) {
      window.location.reload();
    } else if (button?.hasAttribute("data-update-dismiss")) {
      dismissed = getAvailableUpdate();
      this.open = false;
    }
  };

  connectedCallback(): void {
    this.render();
    this.addEventListener("click", this.onClick);
    document.addEventListener(UPDATE_AVAILABLE_EVENT, this.onUpdate);
    const update = getAvailableUpdate();
    if (update && update !== dismissed) this.open = true;
  }

  disconnectedCallback(): void {
    this.removeEventListener("click", this.onClick);
    document.removeEventListener(UPDATE_AVAILABLE_EVENT, this.onUpdate);
  }

  attributeChangedCallback(name: string, oldValue: string | null, newValue: string | null): void {
    if (!this.isConnected || oldValue === newValue) return;
    if (name === "open") this.sync();
    else this.render();
  }

  get open(): boolean {
    return this.hasAttribute("open");
  }

  set open(value: boolean) {
    this.toggleAttribute("open", value);
  }

  private render(): void {
    const reload = escapeHtml(this.getAttribute("reload-label") ?? DEFAULT_LABELS.reload);
    const dismiss = escapeHtml(this.getAttribute("dismiss-label") ?? DEFAULT_LABELS.dismiss);
    this.innerHTML =
      '<div class="update-notice"><p class="update-notice__message" role="status"></p>' +
      `<button type="button" class="update-notice__reload" data-update-reload>${reload}</button>` +
      `<button type="button" class="update-notice__dismiss" data-update-dismiss aria-label="${dismiss}">` +
      '<span aria-hidden="true">×</span></button></div>';
    this.sync();
  }

  /** The status is always there, and filled when the notice opens: a screen reader announces a change, not a new region. */
  private sync(): void {
    const status = this.querySelector('[role="status"]');
    if (status) status.textContent = this.open ? (this.getAttribute("message") ?? DEFAULT_LABELS.message) : "";
    for (const button of this.querySelectorAll("button")) button.hidden = !this.open;
  }
}

export interface RegisterUpdateNoticeOptions {
  /**
   * Add the default styles to the document. Set to false to bring your own styles instead.
   * @default true
   */
  styles?: boolean;
}

/** Defines `<update-notice>` and adds its styles. Does nothing when the element is already defined. */
export function registerUpdateNotice({ styles = true }: RegisterUpdateNoticeOptions = {}): void {
  if (customElements.get("update-notice")) return;
  if (styles) {
    // Not a <style>: a view transition would remove it, and a Content Security Policy can block it.
    const sheet = new CSSStyleSheet();
    sheet.replaceSync(UPDATE_NOTICE_STYLES);
    document.adoptedStyleSheets = [...document.adoptedStyleSheets, sheet];
  }
  customElements.define("update-notice", UpdateNoticeElement);
}
