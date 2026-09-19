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

      // Toggle tab contents
      contents.forEach((c) => {
        if (c.id === `tab-${targetId}`) {
          c.classList.add('tab-content--active');
        } else {
          c.classList.remove('tab-content--active');
        }
      });
    });
  });
}
