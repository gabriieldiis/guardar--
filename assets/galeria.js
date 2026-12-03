/* Visualizador de peças e modal dos cards bloqueados. Carregado só nas páginas que têm galeria.
   Nada aqui é necessário para ver o site: sem JS, a legenda e a capa continuam visíveis. */
(function () {
  'use strict';
  var root = document.documentElement;

  /* ── Visualizador em tela cheia ─────────────────────────────────────────── */
  var viewer, stage, img, srcWebp, capEl, countEl, prevBtn, nextBtn, list = [], idx = 0, opener = null, touchX = null;

  function build() {
    viewer = document.createElement('dialog');
    viewer.className = 'viewer';
    viewer.setAttribute('aria-label', 'Visualizador');
    viewer.innerHTML =
      '<div class="viewer-bar"><div class="viewer-cap" aria-live="polite"></div>' +
      '<div style="display:flex;align-items:center;gap:10px"><span class="viewer-count" aria-hidden="true"></span>' +
      '<button class="viewer-btn viewer-close" type="button">Fechar</button></div></div>' +
      '<div class="viewer-stage"><button class="viewer-btn viewer-nav prev" type="button" aria-label="Peça anterior">←</button>' +
      '<picture><source type="image/webp"><img class="viewer-img" alt=""></picture>' +
      '<button class="viewer-btn viewer-nav next" type="button" aria-label="Próxima peça">→</button></div>';
    document.body.appendChild(viewer);
    stage = viewer.querySelector('.viewer-stage');
    img = viewer.querySelector('.viewer-img');
    srcWebp = viewer.querySelector('source');
    capEl = viewer.querySelector('.viewer-cap');
    countEl = viewer.querySelector('.viewer-count');
    prevBtn = viewer.querySelector('.prev');
    nextBtn = viewer.querySelector('.next');
    viewer.querySelector('.viewer-close').addEventListener('click', function () { viewer.close(); });
    prevBtn.addEventListener('click', function () { go(-1); });
    nextBtn.addEventListener('click', function () { go(1); });
    viewer.addEventListener('keydown', function (e) {
      if (e.key === 'ArrowLeft') { e.preventDefault(); e.stopPropagation(); go(-1); }
      else if (e.key === 'ArrowRight') { e.preventDefault(); e.stopPropagation(); go(1); }
    });
    viewer.addEventListener('click', function (e) { if (e.target === viewer || e.target === stage) viewer.close(); });
    stage.addEventListener('touchstart', function (e) { touchX = e.touches.length === 1 ? e.touches[0].clientX : null; }, { passive: true });
    stage.addEventListener('touchend', function (e) {
      if (touchX === null || !viewer.classList.contains('is-fit')) return;
      var dx = e.changedTouches[0].clientX - touchX; touchX = null;
      if (Math.abs(dx) > 60) go(dx < 0 ? 1 : -1);
    }, { passive: true });
    viewer.addEventListener('close', function () {
      root.style.overflow = '';
      if (opener && document.contains(opener)) opener.focus({ preventScroll: true });
      opener = null;
    });
  }

  function show() {
    var b = list[idx];
    var tall = b.hasAttribute('data-tall');
    viewer.classList.toggle('is-fit', !tall);
    srcWebp.srcset = b.getAttribute('data-full') || '';
    img.src = b.getAttribute('data-full-jpg') || b.getAttribute('data-full');
    img.alt = b.getAttribute('data-alt') || '';
    capEl.innerHTML = '';
    var strong = document.createElement('b'); strong.textContent = b.getAttribute('data-cap') || '';
    capEl.appendChild(strong);
    countEl.textContent = list.length > 1 ? (idx + 1) + ' / ' + list.length : '';
    prevBtn.hidden = nextBtn.hidden = list.length < 2;
    stage.scrollTop = 0;
  }
  function go(d) {
    if (list.length < 2) return;
    idx = (idx + d + list.length) % list.length;
    show();
  }
  function openViewer(btn) {
    if (!viewer) build();
    var g = btn.getAttribute('data-viewer');
    list = [].slice.call(document.querySelectorAll('.vw[data-viewer="' + g + '"]'));
    idx = Math.max(0, list.indexOf(btn));
    opener = btn;
    show();
    root.style.overflow = 'hidden';
    viewer.showModal();
    viewer.querySelector('.viewer-close').focus({ preventScroll: true });
  }
  document.addEventListener('click', function (e) {
    var b = e.target.closest && e.target.closest('.vw[data-viewer]');
    if (b) { e.preventDefault(); openViewer(b); }
  });

  /* ── Modal "Conteúdo protegido" ─────────────────────────────────────────── */
  var dlg = document.getElementById('lockdlg');
  if (dlg) {
    var mail = dlg.querySelector('.lockdlg-mail'), lastBtn = null;
    var close = function () { if (dlg.open) dlg.close(); };
    document.addEventListener('click', function (e) {
      var b = e.target.closest && e.target.closest('.lock-btn');
      if (!b) return;
      lastBtn = b;
      var name = b.getAttribute('data-lock') || 'Sistema interno';
      mail.href = 'mailto:gabrieldias1968@gmail.com?subject=' + encodeURIComponent('Sobre o projeto: ' + name);
      dlg.setAttribute('aria-label', 'Conteúdo protegido: ' + name);
      dlg.showModal();
      dlg.querySelector('.lockdlg-close').focus({ preventScroll: true });
    });
    dlg.querySelector('.lockdlg-close').addEventListener('click', close);
    dlg.addEventListener('click', function (e) { if (e.target === dlg) close(); });
    dlg.addEventListener('close', function () { if (lastBtn) lastBtn.focus({ preventScroll: true }); });
  }

  /* vídeos: nunca tocam sozinhos; ao pausar o movimento do site (botão ⏸) os que estiverem tocando também pausam */
  var vids = [].slice.call(document.querySelectorAll('video'));
  vids.forEach(function (v) { v.muted = true; v.autoplay = false; });
  new MutationObserver(function () {
    if (root.getAttribute('data-motion') === 'off') vids.forEach(function (v) { if (!v.paused) v.pause(); });
  }).observe(root, { attributes: true, attributeFilter: ['data-motion'] });
})();
