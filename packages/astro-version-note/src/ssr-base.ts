// SSR-safe HTMLElement base. On the server (Node) HTMLElement is undefined,
// so importing a module whose top-level `class X extends HTMLElement` is
// evaluated would crash. Subclassing this stub keeps module load safe; the
// real component is only instantiated in the browser via customElements.
// On the server the base is plain Object: any class can extend it, and it is never instantiated there.
export const SSRSafeHTMLElement: typeof HTMLElement =
  typeof HTMLElement === "undefined" ? (Object as unknown as typeof HTMLElement) : HTMLElement;
