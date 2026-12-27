import type { DOMWrapper } from "@vue/test-utils";

/**
 * The name a screen reader reads for an element named by its content: its
 * `aria-label`, else its text without the parts marked `aria-hidden`. It skips
 * `aria-labelledby` and CSS hiding, which the elements tested with it don't use.
 */
export function accessibleName(wrapper: DOMWrapper<Element>): string {
  const label = wrapper.element.getAttribute("aria-label");
  if (label !== null) return label;
  const copy = wrapper.element.cloneNode(true) as Element;
  for (const hidden of copy.querySelectorAll('[aria-hidden="true"]')) hidden.remove();
  return copy.textContent ?? "";
}
