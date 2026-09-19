import { state } from './state.js';

export function setupBadgeInteractor() {
  // Listen for badge clicks dispatched from viewport renderer
  window.addEventListener('pilot:click_badge', async (ev) => {
    const sid = ev.detail.sid;
    state.addLog('info', 'INTERACTION', `Dispatched click on Manus Badge [${sid}]`);

    try {
      const res = await fetch('/api/stream/click', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ surface: 'chrome', sid }),
      });
      const data = await res.json();
      if (data.success) {
        showToast(`Badge [${sid}] clicked successfully!`);
      } else {
        showToast(`Badge click error: ${data.error || 'Unknown'}`);
      }
    } catch (err) {
      state.addLog('error', 'INTERACTION', `Badge click request failed: ${err.message}`);
    }
  });

  // Setup click listeners for coordinate clicks on desktop & mobile
  ['chrome', 'desktop', 'mobile'].forEach((surface) => {
    const wrapper = document.getElementById(`wrapper-${surface}`);
    if (!wrapper) return;

    wrapper.addEventListener('click', async (ev) => {
      const rect = wrapper.getBoundingClientRect();
      const clickX = ev.clientX - rect.left;
      const clickY = ev.clientY - rect.top;

      const normX = clickX / rect.width;
      const normY = clickY / rect.height;

      const baseWidth = surface === 'desktop' ? 1920 : surface === 'mobile' ? 1080 : 1280;
      const baseHeight = surface === 'desktop' ? 1080 : surface === 'mobile' ? 2400 : 720;

      const physicalX = Math.round(normX * baseWidth);
      const physicalY = Math.round(normY * baseHeight);

      state.addLog('info', 'INTERACTION', `Physical coordinate click on ${surface}: (${physicalX}, ${physicalY})`);

      try {
        const res = await fetch('/api/stream/click', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ surface, x: physicalX, y: physicalY }),
        });
        const data = await res.json();
        if (data.success) {
          showToast(`Click at (${physicalX}, ${physicalY}) on ${surface}`);
        }
      } catch (err) {
        state.addLog('error', 'INTERACTION', `Click error: ${err.message}`);
      }
    });
  });
}

export function showToast(message) {
  const container = document.getElementById('toast-container');
  if (!container) return;

  const toast = document.createElement('div');
  toast.className = 'toast';
  toast.innerHTML = `<span>⚡</span><span>${message}</span>`;
  container.appendChild(toast);

  setTimeout(() => {
    toast.style.opacity = '0';
    toast.style.transform = 'translateY(10px)';
    setTimeout(() => toast.remove(), 250);
  }, 3500);
}
