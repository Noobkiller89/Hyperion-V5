import { state } from './state.js';
import { imageContentRect } from './viewport-renderer.js';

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
      const imgEl = document.getElementById(`img-${surface}`);
      const content = imgEl && imageContentRect(imgEl);
      if (!content) return;
      // Map to the picture itself (object-fit: contain leaves empty bands), as 0..1 of the image.
      // The server converts it with the surface's real size; no resolution is assumed here.
      const box = imgEl.getBoundingClientRect();
      const normX = (ev.clientX - box.left - content.left) / content.width;
      const normY = (ev.clientY - box.top - content.top) / content.height;
      if (normX < 0 || normX > 1 || normY < 0 || normY > 1) return; // clicked on an empty band

      state.addLog('info', 'INTERACTION', `Click on ${surface} at ${(normX * 100).toFixed(1)}% x ${(normY * 100).toFixed(1)}%`);

      try {
        const res = await fetch('/api/stream/click', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ surface, nx: normX, ny: normY }),
        });
        const data = await res.json();
        if (data.success) {
          showToast(`Click at (${data.x}, ${data.y}) on ${surface}`);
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
