/* Stories: fileira de peças verticais. Componente reutilizável: <section class="stories" data-stories>.
   - Desktop com mouse (≥ 900px), sem movimento reduzido e sem pausa: a seção fica presa (position: sticky) e a fileira anda
     para o lado conforme a página rola. Altura da seção = altura da cena + largura da fileira que sobra, então a rolagem
     termina junto com o último story. Onde há CSS scroll-driven animations (animation-timeline: view()), o CSS move a
     fileira e a barra no compositor; onde não há, este script faz o mesmo com IntersectionObserver + requestAnimationFrame.
   - Celular, tablet, toque, movimento reduzido ou pausa ativa: NADA trava a rolagem. Vira carrossel nativo com
     scroll-snap (deslizar com o dedo), um pedaço do próximo story à mostra, botões ← → e arrastar com o mouse.
   - Sem JS: fica o carrossel nativo (o CSS base já é o carrossel). */
(function () {
  'use strict';
  var secs = [].slice.call(document.querySelectorAll('[data-stories]'));
  if (!secs.length) return;
  var root = document.documentElement;
  var header = document.querySelector('.site-header');
  var mqPin = matchMedia('(min-width:900px) and (hover:hover) and (pointer:fine)');
  var mqRM = matchMedia('(prefers-reduced-motion:reduce)');
  var cssDriven = !!(window.CSS && CSS.supports && CSS.supports('animation-timeline', 'view()'));
  var clamp = function (v, a, b) { return Math.max(a, Math.min(b, v)); };
  var motionOff = function () { return root.getAttribute('data-motion') === 'off'; };
  var wantPin = function () { return mqPin.matches && !mqRM.matches && !motionOff(); };

  secs.forEach(init);

  function init(sec) {
    var pin = sec.querySelector('.stories-pin');
    var vp = sec.querySelector('.stories-vp');
    var track = sec.querySelector('.stories-track');
    var bar = sec.querySelector('.stories-bar i');
    var prev = sec.querySelector('.stories-btn.prev');
    var next = sec.querySelector('.stories-btn.next');
    var items = [].slice.call(track.children);
    var phones = items.map(function (li) { return li.querySelector('.phone'); });
    var pinned = false, travel = 0, visible = false, ticking = false, drag = null, justDragged = false;

    var headerH = function () { return header ? header.offsetHeight : 64; };
    var gap = function () { return parseFloat(getComputedStyle(track).columnGap) || 18; };

    /* ── medidas: altura da seção e distância que a fileira percorre ── */
    function measure() {
      sec.style.setProperty('--hh', headerH() + 'px');
      if (!pinned) return;
      var cs = getComputedStyle(vp);
      travel = Math.max(0, (parseFloat(cs.paddingLeft) || 0) + track.offsetWidth + (parseFloat(cs.paddingRight) || 0) - vp.clientWidth);
      sec.style.setProperty('--travel', travel + 'px');
      sec.style.height = (pin.offsetHeight + travel) + 'px';
    }

    /* ── quadro: posição da fileira, barra, botões e escala do story central ── */
    function update() {
      if (pinned) {
        var r = sec.getBoundingClientRect();
        var p = travel > 0 ? clamp((headerH() - r.top) / travel, 0, 1) : 0;   // a cena cola em top = altura do header; a fileira anda 1:1 com a rolagem até soltar
        if (!cssDriven) {
          track.style.transform = 'translate3d(' + (-p * travel).toFixed(1) + 'px,0,0)';
          bar.style.transform = 'scaleX(' + p.toFixed(4) + ')';
        }
      } else {
        var max = vp.scrollWidth - vp.clientWidth;
        bar.style.transform = 'scaleX(' + (max > 0 ? clamp(vp.scrollLeft / max, 0, 1) : 1).toFixed(4) + ')';
        if (prev) prev.setAttribute('aria-disabled', vp.scrollLeft <= 1 ? 'true' : 'false');
        if (next) next.setAttribute('aria-disabled', vp.scrollLeft >= max - 1 ? 'true' : 'false');
      }
      var still = mqRM.matches || motionOff();
      var vr = vp.getBoundingClientRect(), cx = vr.left + vr.width / 2, g = gap();
      for (var i = 0; i < items.length; i++) {
        var ph = phones[i]; if (!ph) continue;
        var s = 1;
        if (!still) {
          var ir = items[i].getBoundingClientRect();
          s = 1 + 0.04 * clamp(1 - Math.abs(ir.left + ir.width / 2 - cx) / (ir.width + g), 0, 1);
        }
        ph.style.transform = s > 1.0005 ? 'scale(' + s.toFixed(4) + ')' : '';
      }
    }
    function schedule() {
      if (ticking || !visible) return;
      ticking = true;
      requestAnimationFrame(function () { ticking = false; update(); });
    }

    /* ── modo: preso (desktop) ou carrossel nativo ── */
    function apply() {
      var want = wantPin();
      if (want !== pinned) {
        pinned = want;
        sec.classList.toggle('is-pinned', pinned);
        sec.classList.toggle('tl', pinned && cssDriven);
        if (pinned) { vp.scrollLeft = 0; }
        else {
          sec.style.height = ''; sec.style.removeProperty('--travel');
          track.style.transform = ''; bar.style.transform = '';
        }
      }
      measure();
      recheck();
      update();
    }
    function recheck() { var r = sec.getBoundingClientRect(); visible = r.bottom > -200 && r.top < innerHeight + 200; }

    var io = 'IntersectionObserver' in window ? new IntersectionObserver(function (es) {
      visible = es[es.length - 1].isIntersecting; if (visible) schedule();
    }, { rootMargin: '200px 0px' }) : null;
    if (io) io.observe(sec);

    addEventListener('scroll', schedule, { passive: true });
    vp.addEventListener('scroll', schedule, { passive: true });
    addEventListener('resize', function () { measure(); schedule(); });
    if ('ResizeObserver' in window) new ResizeObserver(function () { measure(); schedule(); }).observe(track);
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(function () { measure(); schedule(); });
    addEventListener('load', function () { measure(); schedule(); });
    var onChange = function () { apply(); };
    mqPin.addEventListener ? mqPin.addEventListener('change', onChange) : mqPin.addListener(onChange);
    mqRM.addEventListener ? mqRM.addEventListener('change', onChange) : mqRM.addListener(onChange);
    new MutationObserver(onChange).observe(root, { attributes: true, attributeFilter: ['data-motion'] });

    /* ── botões ← → (carrossel) ── */
    function step(dir) {
      var w = (items[0] ? items[0].offsetWidth : 240) + gap();
      vp.scrollBy({ left: dir * w, behavior: (mqRM.matches || motionOff()) ? 'auto' : 'smooth' });
    }
    if (prev) prev.addEventListener('click', function () { if (prev.getAttribute('aria-disabled') !== 'true') step(-1); });
    if (next) next.addEventListener('click', function () { if (next.getAttribute('aria-disabled') !== 'true') step(1); });

    /* ── teclado: Tab passa pelos stories; ← → andam na fileira sem trocar de página; nada prende o foco ── */
    function focusable(li) { return li.querySelector('.vw, video'); }
    sec.addEventListener('keydown', function (e) {
      if ((e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') || e.altKey || e.ctrlKey || e.metaKey) return;
      e.stopPropagation();                                    // site.js usa ← → para trocar de página
      if (e.target.tagName === 'VIDEO') return;               // dentro do vídeo, as setas são do player
      var dir = e.key === 'ArrowRight' ? 1 : -1;
      if (!pinned) { step(dir); return; }
      var li = e.target.closest && e.target.closest('.story');
      var i = items.indexOf(li);
      var to = items[clamp((i < 0 ? 0 : i) + dir, 0, items.length - 1)];
      var f = to && focusable(to);
      if (f) f.focus();
    });
    sec.addEventListener('focusin', function (e) {            // preso: leva a fileira até o story que recebeu o foco
      if (!pinned) return;
      var li = e.target.closest && e.target.closest('.story');
      if (!li) return;
      var vr = vp.getBoundingClientRect(), lr = li.getBoundingClientRect();
      if (lr.left >= vr.left && lr.right <= vr.right) return;
      var pad = parseFloat(getComputedStyle(vp).paddingLeft) || 0;
      var x = lr.left - track.getBoundingClientRect().left + pad;
      var want = clamp(x + lr.width / 2 - vp.clientWidth / 2, 0, travel);
      var top = scrollY + sec.getBoundingClientRect().top + want;
      scrollTo({ top: top, behavior: 'auto' });
    });

    /* ── arrastar com o mouse no carrossel (no toque, o navegador já faz) ── */
    vp.addEventListener('pointerdown', function (e) {
      if (pinned || e.pointerType !== 'mouse' || e.button !== 0 || (e.target.closest && e.target.closest('video'))) return;
      drag = { x: e.clientX, left: vp.scrollLeft, moved: false };
    });
    addEventListener('pointermove', function (e) {
      if (!drag) return;
      var dx = e.clientX - drag.x;
      if (!drag.moved && Math.abs(dx) > 5) { drag.moved = true; vp.classList.add('is-dragging'); }
      if (drag.moved) vp.scrollLeft = drag.left - dx;
    });
    function endDrag() {
      if (!drag) return;
      if (drag.moved) { justDragged = true; setTimeout(function () { justDragged = false; }, 0); }
      vp.classList.remove('is-dragging'); drag = null;
    }
    addEventListener('pointerup', endDrag); addEventListener('pointercancel', endDrag);
    vp.addEventListener('click', function (e) { if (justDragged) { e.preventDefault(); e.stopPropagation(); } }, true);
    vp.addEventListener('dragstart', function (e) { e.preventDefault(); });

    apply();
  }
})();
