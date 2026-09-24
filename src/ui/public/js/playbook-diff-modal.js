// Playbook diff and lineage modal: latest patch diff, history snapshots and rollback.
import { showToast } from './badge-interactor.js';

// Helper: Format raw unified diff into syntax-colored HTML lines
export function formatDiffHtml(diffText) {
  if (!diffText || typeof diffText !== 'string') {
    return '<span class="diff-line--normal">// No hay diff disponible o sin cambios detectados.</span>';
  }

  const lines = diffText.split('\n');
  return lines
    .map((line) => {
      const escaped = line.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
      if (line.startsWith('+++') || line.startsWith('---')) {
        return `<span class="diff-line--hunk" style="font-weight: 700;">${escaped}</span>`;
      }
      if (line.startsWith('@@')) {
        return `<span class="diff-line--hunk">${escaped}</span>`;
      }
      if (line.startsWith('+')) {
        return `<span class="diff-line--add">${escaped}</span>`;
      }
      if (line.startsWith('-')) {
        return `<span class="diff-line--del">${escaped}</span>`;
      }
      return `<span class="diff-line--normal">${escaped}</span>`;
    })
    .join('');
}

/** `onChange` runs after a rollback so the caller can refresh its metrics. */
export function setupDiffModal({ onChange }) {
  const diffModal = document.getElementById('playbook-diff-modal');
  const btnCloseDiffModal = document.getElementById('btn-close-diff-modal');
  const diffModalPbName = document.getElementById('diff-modal-playbook-name');
  const diffModalMeta = document.getElementById('diff-modal-patch-meta');
  const diffModalContent = document.getElementById('diff-modal-content');
  const diffModalLineageList = document.getElementById('diff-modal-lineage-list');
  const btnDiffRollback = document.getElementById('btn-diff-modal-rollback');
  let activePlaybookForDiff = '';

  // Open Diff & Lineage Modal
  async function openDiffModalFor(name) {
    activePlaybookForDiff = name;
    if (!diffModal) return;
    diffModal.classList.add('modal-backdrop--open');

    if (diffModalPbName) diffModalPbName.textContent = `${name}.ts`;
    if (diffModalMeta) diffModalMeta.textContent = 'Consultando ledger de auditoría y .history/...';
    if (diffModalContent) diffModalContent.innerHTML = '<span class="diff-line--normal">// Cargando diff unificado...</span>';
    if (diffModalLineageList) diffModalLineageList.innerHTML = '<div style="font-size: 11px; color: var(--text-muted);">Cargando...</div>';

    try {
      const res = await fetch(`/api/playbooks/history?name=${encodeURIComponent(name)}`);
      const data = await res.json();

      if (data.success) {
        const patchCount = data.history.length;
        if (diffModalMeta) {
          diffModalMeta.textContent = `Parches aplicados: ${patchCount} | Snapshots históricos: ${data.lineage ? data.lineage.length : 0}`;
        }

        // Render latest diff or history diffs
        if (data.history.length > 0) {
          const latest = data.history[data.history.length - 1];
          const diffText = latest.diffFormatted || latest.patchDetails?.diffText || '';
          if (diffModalContent) {
            diffModalContent.innerHTML = formatDiffHtml(diffText);
          }
        } else {
          if (diffModalContent) {
            diffModalContent.innerHTML = '<span class="diff-line--normal">// No se registran parches aplicados a este playbook. El código original está intacto.</span>';
          }
        }

        // Render lineage snapshots
        if (diffModalLineageList) {
          diffModalLineageList.innerHTML = '';
          if (data.lineage && data.lineage.length > 0) {
            data.lineage.forEach((entry) => {
              const row = document.createElement('div');
              row.style.cssText =
                'display: flex; justify-content: space-between; align-items: center; background: hsla(220, 39%, 6%, 0.8); padding: 4px 8px; border-radius: 4px; font-size: 10px; font-family: var(--font-mono);';
              const dateStr = new Date(entry.timestamp).toLocaleTimeString();
              row.innerHTML = `
                <span>📦 ${entry.snapshotFile}</span>
                <span style="color: var(--accent-purple);">${entry.strategy}</span>
                <span style="color: var(--accent-emerald);">&lt;${entry.tokensSpent} tokens</span>
                <span style="color: var(--text-muted);">${dateStr}</span>
              `;
              diffModalLineageList.appendChild(row);
            });
          } else {
            diffModalLineageList.innerHTML = '<div style="font-size: 10px; color: var(--text-muted);">Sin snapshots en .history/ todavía.</div>';
          }
        }
      }
    } catch (err) {
      if (diffModalContent) {
        diffModalContent.innerHTML = `<span class="diff-line--del">// Error al cargar auditoría: ${err.message}</span>`;
      }
    }
  }

  if (btnCloseDiffModal) {
    btnCloseDiffModal.addEventListener('click', () => {
      if (diffModal) diffModal.classList.remove('modal-backdrop--open');
    });
  }

  // Rollback Patch Handler inside Diff Modal
  if (btnDiffRollback) {
    btnDiffRollback.addEventListener('click', async () => {
      if (!activePlaybookForDiff) return;
      if (!confirm(`¿Confirmas revertir [${activePlaybookForDiff}] a su último backup (.bak)?`)) return;

      try {
        const res = await fetch('/api/playbooks/rollback', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ name: activePlaybookForDiff }),
        });
        const data = await res.json();
        if (data.success) {
          showToast(`⏪ Rollback exitoso para [${activePlaybookForDiff}]`);
          await openDiffModalFor(activePlaybookForDiff);
          await onChange();
        } else {
          showToast(`Error de rollback: ${data.error || 'No se encontró archivo de backup'}`);
        }
      } catch (err) {
        showToast(`Fallo en rollback: ${err.message}`);
      }
    });
  }

  return openDiffModalFor;
}
