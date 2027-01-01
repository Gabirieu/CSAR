// ================= CSAR 3.0 — BLINDAGEM DE ASSETS E CLIENTE =================
// Proteção contra cópia casual (arraste de imagens, menu de contexto em canvas/assets, atalhos de salvar/fonte),
// preservando 100% a digitação em campos de texto (codinome, código de sala, senha).
// Desenvolvido por FGDeveloper's.
(() => {
  const isEditable = (el) => {
    if (!el) return false;
    const tag = (el.tagName || '').toUpperCase();
    return tag === 'INPUT' || tag === 'TEXTAREA' || el.isContentEditable;
  };

  // Bloqueia menu de contexto fora de campos editáveis
  document.addEventListener('contextmenu', (e) => {
    if (!isEditable(e.target)) e.preventDefault();
  });

  // Bloqueia arrastar imagens/ícones para salvar
  document.addEventListener('dragstart', (e) => {
    if (!isEditable(e.target)) e.preventDefault();
  });

  // Bloqueia atalhos de salvar página (Ctrl+S) e exibir código-fonte (Ctrl+U)
  document.addEventListener('keydown', (e) => {
    const key = (e.key || '').toLowerCase();
    if ((e.ctrlKey || e.metaKey) && (key === 's' || key === 'u')) {
      e.preventDefault();
      return false;
    }
    if ((e.ctrlKey || e.metaKey) && e.shiftKey && (key === 'i' || key === 'j' || key === 'c')) {
      e.preventDefault();
      return false;
    }
    if (key === 'f12') {
      e.preventDefault();
      return false;
    }
  });

  // Evita clique em iframes maliciosos (camada extra além de X-Frame-Options: DENY)
  try {
    if (window.top !== window.self) {
      window.top.location = window.self.location.href;
    }
  } catch { /* bloqueado pelo navegador */ }
})();
