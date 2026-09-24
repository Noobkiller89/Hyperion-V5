// Playbook source-code modal: shows a playbook's file and lets the user copy it.
import { showToast } from './badge-interactor.js';

export function setupCodeModal() {
  const codeModal = document.getElementById('playbook-code-modal');
  const btnCloseCodeModal = document.getElementById('btn-close-code-modal');
  const codeModalFilePath = document.getElementById('code-modal-filepath');
  const codeModalContent = document.getElementById('code-modal-content');
  const btnCopyCode = document.getElementById('btn-copy-code');

  // Open Code Source Modal
  async function openCodeModalFor(name) {
    if (!codeModal) return;
    codeModal.classList.add('modal-backdrop--open');
    if (codeModalFilePath) codeModalFilePath.textContent = `Cargando código de ${name}...`;
    if (codeModalContent) codeModalContent.textContent = '// Obteniendo código fuente...';

    try {
      const res = await fetch(`/api/playbooks/source?name=${encodeURIComponent(name)}`);
      const data = await res.json();
      if (data.success) {
        if (codeModalFilePath) codeModalFilePath.textContent = data.filePath;
        if (codeModalContent) codeModalContent.textContent = data.source;
      } else {
        if (codeModalContent) codeModalContent.textContent = `// Error: ${data.error}`;
      }
    } catch (err) {
      if (codeModalContent) codeModalContent.textContent = `// Error de conexión: ${err.message}`;
    }
  }

  if (btnCloseCodeModal) {
    btnCloseCodeModal.addEventListener('click', () => {
      if (codeModal) codeModal.classList.remove('modal-backdrop--open');
    });
  }

  if (btnCopyCode) {
    btnCopyCode.addEventListener('click', async () => {
      if (!codeModalContent) return;
      const text = codeModalContent.textContent || '';
      try {
        await navigator.clipboard.writeText(text);
      } catch {
        // The Clipboard API needs a focused document; fall back to the classic copy command.
        const area = document.createElement('textarea');
        area.value = text;
        area.style.cssText = 'position:fixed;opacity:0;';
        document.body.appendChild(area);
        area.select();
        const ok = document.execCommand('copy');
        area.remove();
        if (!ok) {
          showToast('No se pudo copiar: selecciona el codigo y usa Ctrl+C');
          return;
        }
      }
      showToast('Código copiado al portapapeles');
    });
  }

  return openCodeModalFor;
}
