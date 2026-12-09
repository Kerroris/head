// DOM lookups of the `data-tutorial="<id>"` anchors the game puts on its controls (docs/TUTORIAL.md).

// Class of the coach's root element (Coach.jsx): focus or a hit inside it is not the game's.
export const COACH_ROOT_CLASS = 'coach';

const FOCUSABLE = 'button:not([disabled]), [href], input:not([disabled]), select, textarea, [tabindex]';
const SCROLLS = /(auto|scroll)/;

export const anchorSelector = (id) => `[data-tutorial="${CSS.escape(id)}"]`;

const isRendered = (node) => node.getClientRects().length > 0;

/** The anchor on screen: some exist once per layout and CSS hides the other copy. */
export function findVisibleAnchor(id) {
  const nodes = document.querySelectorAll(anchorSelector(id));
  return Array.from(nodes).find(isRendered) ?? null;
}

// The race's <main> scrolls like the page, so it is never moved; only inner panels are.
function scrollingParent(node) {
  for (let parent = node.parentElement; parent; parent = parent.parentElement) {
    if (parent === document.body || parent.tagName === 'MAIN') return null;
    const style = getComputedStyle(parent);
    const canScrollY = SCROLLS.test(style.overflowY) && parent.scrollHeight > parent.clientHeight;
    const canScrollX = SCROLLS.test(style.overflowX) && parent.scrollWidth > parent.clientWidth;
    if (canScrollY || canScrollX) return parent;
  }
  return null;
}

function scrollDelta(start, end, boxStart, boxEnd) {
  if (start < boxStart) return start - boxStart;
  return end > boxEnd ? end - boxEnd : 0;
}

/** Scrolls `node` into view inside its nearest scrolling panel (the dock, the hand, the bubble). */
export function revealInPanel(node) {
  const panel = scrollingParent(node);
  if (!panel) return;
  const box = panel.getBoundingClientRect();
  const rect = node.getBoundingClientRect();
  panel.scrollTop += scrollDelta(rect.top, rect.bottom, box.top, box.bottom);
  panel.scrollLeft += scrollDelta(rect.left, rect.right, box.left, box.right);
}

/** Focuses `node` and shows it inside its panel; the page itself never scrolls. */
export function focusInView(node) {
  revealInPanel(node);
  node.focus({ preventScroll: true });
}

// Hit test at the centre: the control is on screen and no game element (a card, a panel) covers it.
// The coach's own layers are skipped: the bubble can be collapsed, so it never makes a step skippable.
function isUnobstructed(control) {
  const rect = control.getBoundingClientRect();
  const x = rect.left + rect.width / 2;
  const y = rect.top + rect.height / 2;
  const { clientWidth, clientHeight } = document.documentElement;
  if (x < 0 || y < 0 || x >= clientWidth || y >= clientHeight) return false;
  const hit = document.elementsFromPoint(x, y).find((node) => !node.closest('.' + COACH_ROOT_CLASS));
  return hit !== undefined && control.contains(hit);
}

// Enabled, rendered controls of an anchor; in a radio group (the gear lever) the checked option
// first, because it holds the group's focus.
function controlsIn(anchor) {
  const candidates = anchor.matches(FOCUSABLE) ? [anchor] : anchor.querySelectorAll(FOCUSABLE);
  const usable = Array.from(candidates)
    .filter((node) => isRendered(node) && !node.closest('[aria-disabled="true"]'));
  const isChecked = (node) => node.getAttribute('aria-checked') === 'true';
  return [...usable.filter(isChecked), ...usable.filter((node) => !isChecked(node))];
}

const controlsOf = (ids) => ids.flatMap((id) => {
  const anchor = findVisibleAnchor(id);
  return anchor ? controlsIn(anchor) : [];
});

/**
 * Whether a control of the anchors `ids` can be used: enabled (no `disabled`, no `aria-disabled`)
 * and either uncovered on screen or inside a panel that can scroll it into view. Reads only.
 */
export const hasReachableControl = (ids) => controlsOf(ids)
  .some((control) => isUnobstructed(control) || scrollingParent(control) !== null);

/**
 * Reveals the controls of `ids` in order inside their panels and focuses the first one that ends up
 * uncovered on screen. Returns it, or null when none can be reached (the caller offers a skip).
 */
export function focusReachableControl(ids) {
  for (const control of controlsOf(ids)) {
    revealInPanel(control);
    if (isUnobstructed(control)) {
      control.focus({ preventScroll: true });
      return control;
    }
  }
  return null;
}
