import { state } from './state.js';

/**
 * Where the picture is really drawn inside its <img> box. The image uses object-fit: contain, so a
 * phone screenshot in a wide card has empty bands on both sides; clicks and badges must be mapped to
 * this rectangle, not to the whole box. Values are in px relative to the box's top-left corner.
 */
export function imageContentRect(imgEl) {
  const boxW = imgEl.clientWidth;
  const boxH = imgEl.clientHeight;
  const natW = imgEl.naturalWidth || boxW;
  const natH = imgEl.naturalHeight || boxH;
  if (!boxW || !boxH || !natW || !natH) return null;
  const scale = Math.min(boxW / natW, boxH / natH);
  const width = natW * scale;
  const height = natH * scale;
  return { left: (boxW - width) / 2, top: (boxH - height) / 2, width, height };
}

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
    const rect = imageContentRect(imgEl);
    if (rect && frameData.badges && Array.isArray(frameData.badges)) {
      // Badge centres are in CSS px of the page = the frame's click space (width x height).
      const frameW = frameData.width;
      const frameH = frameData.height;

      frameData.badges.forEach((b) => {
        if (!b.center) return;
        const normX = b.center.x / frameW;
        const normY = b.center.y / frameH;

        const badgeEl = document.createElement('div');
        badgeEl.className = 'stream-badge';
        badgeEl.textContent = b.sid;
        badgeEl.title = `[${b.sid}] <${b.tag}> ${b.text || ''}`;
        badgeEl.style.left = `${rect.left + normX * rect.width}px`;
        badgeEl.style.top = `${rect.top + normY * rect.height}px`;

        badgeEl.addEventListener('click', (ev) => {
          ev.stopPropagation();
          window.dispatchEvent(new CustomEvent('pilot:click_badge', { detail: { sid: b.sid } }));
        });

        overlayEl.appendChild(badgeEl);
      });
    }
  }
}

export async function fetchSurfaceFrame(surface, force = false) {
  try {
    const res = await fetch(`/api/stream/frame/${surface}${force ? '?force=true' : ''}`);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const frame = await res.json();
    renderViewportFrame(surface, frame);
    return frame;
  } catch (err) {
    // Handled silently
    return null;
  }
}
