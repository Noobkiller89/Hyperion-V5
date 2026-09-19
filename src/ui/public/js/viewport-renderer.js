import { state } from './state.js';

export function renderViewportFrame(surface, frameData) {
  const imgEl = document.getElementById(`img-${surface}`);
  const overlayEl = document.getElementById(`overlay-${surface}`);
  const metaEl = document.getElementById(`meta-${surface}`);

  if (!imgEl) return;

  if (frameData.dataUrl) {
    imgEl.src = frameData.dataUrl;
  }

  if (metaEl) {
    metaEl.textContent = `${frameData.width || 0}x${frameData.height || 0} px • ${new Date(frameData.timestamp).toLocaleTimeString()}`;
  }

  // Render Manus Badges if Chrome surface
  if (surface === 'chrome' && overlayEl) {
    overlayEl.innerHTML = '';
    if (frameData.badges && Array.isArray(frameData.badges)) {
      const containerWidth = overlayEl.clientWidth || 640;
      const containerHeight = overlayEl.clientHeight || 360;
      const frameW = frameData.width || 1280;
      const frameH = frameData.height || 720;

      frameData.badges.forEach((b) => {
        if (!b.center) return;
        const normX = b.center.x / frameW;
        const normY = b.center.y / frameH;

        const badgeEl = document.createElement('div');
        badgeEl.className = 'stream-badge';
        badgeEl.textContent = b.sid;
        badgeEl.title = `[${b.sid}] <${b.tag}> ${b.text || ''}`;
        badgeEl.style.left = `${normX * 100}%`;
        badgeEl.style.top = `${normY * 100}%`;

        badgeEl.addEventListener('click', (ev) => {
          ev.stopPropagation();
          window.dispatchEvent(new CustomEvent('pilot:click_badge', { detail: { sid: b.sid } }));
        });

        overlayEl.appendChild(badgeEl);
      });
    }
  }
}

export async function fetchSurfaceFrame(surface) {
  try {
    const res = await fetch(`/api/stream/frame/${surface}`);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const frame = await res.json();
    renderViewportFrame(surface, frame);
  } catch (err) {
    // Handled silently
  }
}
