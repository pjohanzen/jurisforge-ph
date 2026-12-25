import type { Page } from "@playwright/test";

export interface LayoutProblem {
  rule: "overflow" | "clipped" | "input-font" | "tap-target" | "heading" | "cat";
  detail: string;
}

/**
 * Measures the rendered page. Inline links inside a sentence are exempt from the
 * 44px rule, as they are in WCAG 2.5.8. A control inside a label is measured by its label.
 */
export function auditLayout(page: Page, touch: boolean): Promise<LayoutProblem[]> {
  return page.evaluate((isTouch) => {
    const problems: LayoutProblem[] = [];
    const width = window.innerWidth;

    const describe = (el: Element) => {
      const name =
        el.getAttribute("aria-label") ||
        el.getAttribute("title") ||
        el.textContent?.trim().replace(/\s+/g, " ").slice(0, 40) ||
        el.getAttribute("placeholder") ||
        "";
      return `<${el.tagName.toLowerCase()}> "${name}"`;
    };
    const visible = (el: Element) => {
      const rect = el.getBoundingClientRect();
      if (rect.width === 0 || rect.height === 0) return false;
      if (el.closest('[aria-hidden="true"], [inert]')) return false;
      return (el as HTMLElement).checkVisibility({ opacityProperty: true, visibilityProperty: true });
    };
    const scrollsSideways = (el: Element) => {
      for (let node = el.parentElement; node; node = node.parentElement) {
        const { overflowX } = getComputedStyle(node);
        if ((overflowX === "auto" || overflowX === "scroll") && node.scrollWidth > node.clientWidth) {
          return true;
        }
      }
      return false;
    };

    const scrollWidth = document.documentElement.scrollWidth;
    if (scrollWidth > width) {
      problems.push({ rule: "overflow", detail: `scrollWidth ${scrollWidth} > ${width}` });
    }

    const controls = document.querySelectorAll(
      "a[href], button, input:not([type=hidden]), select, textarea, [role=button], [role=switch], [role=tab]"
    );
    for (const el of controls) {
      if (!visible(el)) continue;
      const rect = el.getBoundingClientRect();
      if ((rect.right > width + 1 || rect.left < -1) && !scrollsSideways(el)) {
        problems.push({
          rule: "clipped",
          detail: `${describe(el)} spans ${Math.round(rect.left)} to ${Math.round(rect.right)}`,
        });
      }
      if (!isTouch) continue;

      const typed = el.matches("select, textarea, input:not([type=checkbox]):not([type=radio]):not([type=range])");
      if (typed) {
        const size = parseFloat(getComputedStyle(el).fontSize);
        if (size < 16) problems.push({ rule: "input-font", detail: `${describe(el)} is ${size}px` });
      }

      const inSentence =
        el.tagName === "A" &&
        getComputedStyle(el).display.startsWith("inline") &&
        Boolean(el.closest("p, li")) &&
        (el.closest("p, li")?.textContent?.trim().length ?? 0) > (el.textContent?.trim().length ?? 0);
      if (inSentence) continue;
      const label = el.matches("input") ? el.closest("label") : null;
      const box = label ? label.getBoundingClientRect() : rect;
      if (box.height < 43.5 || box.width < 43.5) {
        problems.push({
          rule: "tap-target",
          detail: `${describe(el)} is ${Math.round(box.width)}x${Math.round(box.height)}`,
        });
      }
    }

    const headings = [...document.querySelectorAll("h1")].filter(visible).length;
    if (headings !== 1) problems.push({ rule: "heading", detail: `${headings} visible h1 elements` });

    const cats = [...document.querySelectorAll('img[src*="/mascot/"]')].filter(visible).length;
    if (cats > 1) problems.push({ rule: "cat", detail: `${cats} cats on screen` });

    return problems;
  }, touch) as Promise<LayoutProblem[]>;
}
