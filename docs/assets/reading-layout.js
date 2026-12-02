/* Shared reading aids stay small while page-specific study tools load on demand. */
(() => {
  "use strict";
  function revealAnchor() {
    let id;
    try { id = decodeURIComponent(location.hash.slice(1)); } catch (_) { return; }
    const target = id && document.getElementById(id);
    if (!target) return;
    for (let parent = target.parentElement; parent; parent = parent.parentElement) {
      if (parent.tagName === "DETAILS") parent.open = true;
    }
  }

  function updateTable(wrap) {
    const overflowing = wrap.scrollWidth > wrap.clientWidth + 1;
    if (overflowing) {
      wrap.tabIndex = 0;
      wrap.setAttribute("role", "region");
      const caption = wrap.querySelector("caption");
      wrap.setAttribute("aria-label", caption?.textContent.trim() || "가로로 스크롤하는 표");
    } else {
      wrap.removeAttribute("tabindex");
      wrap.removeAttribute("role");
      wrap.removeAttribute("aria-label");
    }
  }

  let observer;
  function updateDisclosures() {
    document.querySelectorAll("[data-archive-toggle]").forEach(button => {
      const input = document.getElementById(button.dataset.archiveToggle);
      const panel = document.getElementById(button.getAttribute("aria-controls"));
      if (!input || !panel) return;
      // A desktop sidebar/search can remain visible with its mobile toggle off.
      const rect = panel.getBoundingClientRect();
      const rendered = panel.checkVisibility
        ? panel.checkVisibility({visibilityProperty: true, opacityProperty: true})
        : rect.width > 0 && getComputedStyle(panel).visibility !== "hidden";
      const visible = rendered && rect.right > 0 && rect.left < innerWidth
        && rect.bottom > 0 && rect.top < innerHeight;
      button.setAttribute("aria-expanded", String(input.checked || visible));
    });
  }

  document.addEventListener("change", updateDisclosures);
  document.addEventListener("transitionend", updateDisclosures);
  window.addEventListener("resize", updateDisclosures);
  // The theme also closes panels programmatically (Escape, result selection).
  document.addEventListener("click", () => requestAnimationFrame(updateDisclosures));
  document.addEventListener("keydown", event => {
    const button = event.target.closest?.("[data-archive-toggle]");
    if (event.key === "Escape") {
      const inSearch = event.target.closest?.(".md-search");
      const drawer = document.getElementById("__drawer");
      const inDrawer = event.target.closest?.(".md-sidebar--primary");
      if (inDrawer && drawer?.checked) {
        event.preventDefault();
        drawer.click();
      }
      requestAnimationFrame(() => {
        const control = inSearch ? "__search" : inDrawer ? "__drawer" : null;
        const trigger = control && document.querySelector(`header [data-archive-toggle="${control}"]`);
        if (trigger && !document.getElementById(control)?.checked && trigger.getClientRects().length) trigger.focus();
        updateDisclosures();
      });
      return;
    }
    if (!button || !["Enter", " "].includes(event.key) || event.isComposing) return;
    const input = document.getElementById(button.dataset.archiveToggle);
    if (!input || event.repeat) return;
    event.preventDefault();
    event.stopImmediatePropagation();
    input.click();
    requestAnimationFrame(updateDisclosures);
  }, true);

  function init() {
    updateDisclosures();
    revealAnchor();
    observer?.disconnect();
    const tables = document.querySelectorAll(".md-typeset__scrollwrap");
    if (typeof ResizeObserver !== "undefined") {
      observer = new ResizeObserver(entries => entries.forEach(entry => updateTable(entry.target)));
      tables.forEach(wrap => observer.observe(wrap));
    }
    tables.forEach(updateTable);
  }

  window.addEventListener("hashchange", revealAnchor);
  if (typeof document$ !== "undefined") document$.subscribe(init);
  else if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init, {once: true});
  else init();
})();
