/**
 * Hyperion V5 Mission Control - Multi-Tab Navigation Controller
 */

export function setupTabs() {
  const tabs = document.querySelectorAll('.pilot-nav__tab[data-tab]');
  const contents = document.querySelectorAll('.tab-content');

  tabs.forEach((tab) => {
    tab.addEventListener('click', () => {
      const targetId = tab.getAttribute('data-tab');

      // Update tab active states
      tabs.forEach((t) => t.classList.remove('pilot-nav__tab--active'));
      tab.classList.add('pilot-nav__tab--active');

      // Toggle tab contents. targetId is data-tab's value, which is already the full content id
      // (e.g. "tab-terminal") — NOT a bare suffix needing "tab-" prepended. Prepending it here used
      // to compare against "tab-tab-terminal", which never matched anything: every tab but the
      // first (already active by default in the HTML) silently failed to show its content on click.
      contents.forEach((c) => {
        if (c.id === targetId) {
          c.classList.add('tab-content--active');
        } else {
          c.classList.remove('tab-content--active');
        }
      });
    });
  });
}
