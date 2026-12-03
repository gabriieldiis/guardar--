// Portfólio Gabriel Dias
(function () {
  // Espaços para imagem: a que não existir vira um quadro tracejado com o nome do arquivo.
  document.querySelectorAll('.shot img').forEach(function (img) {
    var fig = img.closest('.shot');
    var fail = function () { fig.classList.add('missing'); };
    if (img.complete && img.naturalWidth === 0) fail();
    img.addEventListener('error', fail);
  });

  // Setas do teclado: ← página anterior, → próxima, Esc volta ao menu.
  var b = document.body;
  document.addEventListener('keydown', function (e) {
    var t = e.target;
    if (document.querySelector('dialog[open]')) return; // menu aberto: o Esc fecha o menu e nada navega
    if (t && t.closest && t.closest('.term')) return;    // dentro do terminal: setas e Esc são dele
    if (e.altKey || e.ctrlKey || e.metaKey || (t && (t.isContentEditable || /INPUT|TEXTAREA|SELECT/.test(t.tagName)))) return;
    if (e.key === 'ArrowRight' && b.dataset.next) location.href = b.dataset.next;
    else if (e.key === 'ArrowLeft' && b.dataset.prev) location.href = b.dataset.prev;
    else if (e.key === 'Escape' && b.dataset.menu) location.href = b.dataset.menu;
  });
})();

// ═══ Header, menu do celular e movimento ═════════════════════════════════════
// Blocos: estado de pausa único · relógio único · header sticky · menu <dialog> · dica da pausa
//         · terminal (gaveta no celular, janela no desktop; comandos, tema, desmontar) · (só na home) foto que segue o mouse.
// Desligar um efeito: <html data-off="grain marquee belt seal code parallax terminal"> (qualquer subconjunto).
(function () {
  var scriptSrc = document.currentScript && document.currentScript.src;   // base para carregar vendor/ e desmontar.js sob demanda
  var root = document.documentElement;
  var band = document.querySelector('.hero-band');           // existe só na home
  var off = (root.getAttribute('data-off') || '').split(/\s+/);
  var isOff = function (k) { return off.indexOf(k) !== -1; };
  var rmQuery = matchMedia('(prefers-reduced-motion: reduce)');
  var state = { user: false, tab: !document.hidden, reduce: rmQuery.matches };
  var canMove = function () { return !state.user && !state.reduce && state.tab; };

  // — Controlador: um único lugar decide quando os loops andam —
  // Anda só se: visível na tela, aba visível, sem pausa do usuário e sem prefers-reduced-motion.
  var loops = [].slice.call(document.querySelectorAll('.loop'));
  var seen = new Map();
  function refresh() {
    root.setAttribute('data-motion', (state.user || state.reduce) ? 'off' : 'on'); // o CSS do menu lê isto
    loops.forEach(function (el) { el.classList.toggle('is-running', !!seen.get(el) && canMove()); });
    syncParallax();
    requestAnimationFrame(measureBelt);
  }
  if (loops.length) {
    if ('IntersectionObserver' in window) {
      var io = new IntersectionObserver(function (entries) {
        entries.forEach(function (e) {
          loops.forEach(function (el) { if (el.parentElement === e.target) seen.set(el, e.isIntersecting); });
        });
        refresh();
      });
      var watched = [];
      loops.forEach(function (el) { if (watched.indexOf(el.parentElement) === -1) { watched.push(el.parentElement); io.observe(el.parentElement); } });
    } else { loops.forEach(function (el) { seen.set(el, true); }); }
  }
  // — Esteira de logos: ~28px/s, a duração vem da largura medida do grupo —
  var beltTrack = document.querySelector('.logos-track');
  function measureBelt() {
    if (!beltTrack || getComputedStyle(beltTrack).display !== 'flex') return;
    var w = beltTrack.firstElementChild.getBoundingClientRect().width;
    if (w > 0) beltTrack.style.setProperty('--belt-d', (w / 28).toFixed(1) + 's');
  }
  if (beltTrack) {
    window.addEventListener('resize', measureBelt);
    window.addEventListener('load', measureBelt);
    if ('ResizeObserver' in window) new ResizeObserver(measureBelt).observe(beltTrack.firstElementChild);
  }
  document.addEventListener('visibilitychange', function () { state.tab = !document.hidden; refresh(); scheduleClock(); });
  (rmQuery.addEventListener ? rmQuery.addEventListener.bind(rmQuery, 'change') : rmQuery.addListener.bind(rmQuery))(function (e) { state.reduce = e.matches; refresh(); });

  // — Pausa: UM estado (localStorage) para todos os botões .motion-toggle (header e painel) —
  var toggles = [].slice.call(document.querySelectorAll('.motion-toggle'));
  function applyToggles() {
    toggles.forEach(function (b) { b.setAttribute('aria-pressed', String(state.user)); }); // rótulo fixo; só o ícone muda (CSS)
    refresh();
  }
  try { state.user = localStorage.getItem('fx-paused') === '1'; } catch (err) {}
  toggles.forEach(function (b) {
    b.addEventListener('click', function () {
      state.user = !state.user;
      try { localStorage.setItem('fx-paused', state.user ? '1' : '0'); } catch (err) {}
      applyToggles();
    });
  });
  window.addEventListener('storage', function (e) {            // outra aba mudou a escolha
    if (e.key === 'fx-paused') { state.user = e.newValue === '1'; applyToggles(); }
  });

  // — Relógio: uma função atualiza todos os .seal-time (header e painel), sem aria-live —
  var clocks = [].slice.call(document.querySelectorAll('.seal-time'));
  var clockTimer = 0;
  var scheduleClock = function () {};
  if (clocks.length) {
    var fmt = new Intl.DateTimeFormat('pt-BR', { timeZone: 'America/Sao_Paulo', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
    var tick = function () { var t = fmt.format(new Date()); clocks.forEach(function (c) { c.textContent = t; }); };
    var next = function () { return 60000 - (Date.now() % 60000) + 50; };
    scheduleClock = function () {
      clearTimeout(clockTimer);
      if (document.hidden) return;
      tick();
      clockTimer = setTimeout(function loop() { tick(); clockTimer = setTimeout(loop, next()); }, next());
    };
    scheduleClock();
  }

  applyToggles();

  // — Header sticky: o fio de 1px só aparece depois de rolar (sentinela + IntersectionObserver) —
  var header = document.querySelector('.site-header');
  if (header && 'IntersectionObserver' in window) {
    var sentinel = document.createElement('div');
    sentinel.setAttribute('aria-hidden', 'true');
    sentinel.style.cssText = 'position:absolute;top:0;left:0;width:1px;height:1px;pointer-events:none';
    document.body.insertBefore(sentinel, document.body.firstChild);
    new IntersectionObserver(function (es) { header.classList.toggle('is-scrolled', !es[0].isIntersecting); }).observe(sentinel);
  }

  // — Dica da pausa: Esc a dispensa (WCAG 1.4.13) antes de qualquer navegação —
  var tipWrap = document.querySelector('.tip-wrap');
  if (tipWrap) {
    var tipBtn = tipWrap.querySelector('.motion-toggle');
    var hoverCap = matchMedia('(hover: hover) and (pointer: fine)');
    var undo = function () { tipWrap.classList.remove('tip-off'); };
    tipWrap.addEventListener('mouseleave', undo);
    tipBtn.addEventListener('blur', undo);
    document.addEventListener('keydown', function (e) {
      if (e.key !== 'Escape' || tipWrap.classList.contains('tip-off')) return;
      if (tipBtn.matches(':focus-visible') || (hoverCap.matches && tipWrap.matches(':hover'))) {
        tipWrap.classList.add('tip-off');
        e.stopPropagation();                                    // este Esc só dispensa a dica
      }
    }, true);
  }

  // — Menu do celular: <dialog> nativo, foco devolvido ao botão, rolagem travada —
  var dlg = document.getElementById('menu');
  var openBtn = document.querySelector('.menu-btn');
  if (dlg && openBtn && typeof dlg.showModal === 'function') {
    var mobile = matchMedia('(max-width: 700px)');
    var closeTimer = 0;
    var norm = function (u) { return u.split('#')[0].split('?')[0].replace(/index\.html$/, ''); };

    var openMenu = function () {
      if (!mobile.matches || dlg.open) return;
      clearTimeout(closeTimer);
      dlg.classList.remove('is-closing');
      dlg.showModal();                                          // abre ainda recortado (clip-path fechado)
      root.classList.add('menu-open');
      openBtn.setAttribute('aria-expanded', 'true');
      void dlg.offsetHeight;                                    // fixa o estado recortado antes de transicionar
      dlg.classList.add('is-open');
    };
    var animated = function () { return !state.user && !state.reduce; };
    var finishClose = function () { clearTimeout(closeTimer); if (dlg.open) dlg.close(); };
    var closeMenu = function (instant) {
      if (!dlg.open) return;
      openBtn.setAttribute('aria-expanded', 'false');
      if (instant || !animated()) { finishClose(); return; }
      dlg.classList.add('is-closing');                          // itens ficam visíveis enquanto o painel recolhe
      dlg.classList.remove('is-open');
      clearTimeout(closeTimer);
      closeTimer = setTimeout(finishClose, 300);                // reserva caso o transitionend não dispare
    };
    dlg.addEventListener('transitionend', function (e) {
      if (e.target === dlg && e.propertyName === 'clip-path' && dlg.classList.contains('is-closing')) finishClose();
    });
    dlg.addEventListener('close', function () {                 // único caminho de limpeza (botão, Esc, instantâneo)
      clearTimeout(closeTimer);
      dlg.classList.remove('is-open', 'is-closing');
      root.classList.remove('menu-open');
      openBtn.setAttribute('aria-expanded', 'false');
      openBtn.focus({ preventScroll: true });
    });
    dlg.addEventListener('cancel', function (e) { e.preventDefault(); closeMenu(); }); // Esc e Voltar do Android
    openBtn.addEventListener('click', openMenu);
    dlg.querySelector('.menu-close').addEventListener('click', function () { closeMenu(); });
    dlg.addEventListener('click', function (e) {
      var a = e.target.closest && e.target.closest('a');
      if (!a) return;
      var href = a.getAttribute('href') || '';
      if (norm(a.href) === norm(location.href) && href.indexOf('#') === -1) { e.preventDefault(); closeMenu(); } // já estou nela
      else if (a.hasAttribute('download') || /^(mailto|tel):/.test(href)) { closeMenu(); }                       // não navega
      // outra página: o painel fica até ela entrar (sem piscar a página antiga); fecha no pagehide
    });
    window.addEventListener('pagehide', function () { if (dlg.open) { dlg.close(); } });
    (mobile.addEventListener ? mobile.addEventListener.bind(mobile, 'change') : mobile.addListener.bind(mobile))(function (e) {
      if (!e.matches) closeMenu(true);
    });
  }


  // ─── Terminal (todas as páginas) ──────────────────────────────────────────
  // Celular: pílula "›_ terminal" abre uma gaveta de baixo (arrastável). Desktop: janela flutuante arrastável.
  // Nada aqui é necessário para usar o site. Desligar: <html data-off="terminal">; só a digitação: data-off="code".
  var PAGES = [
    ['inicio', 'index.html', 'Início'], ['quem-sou-eu', 'quem-sou-eu.html', 'Quem sou eu'],
    ['e-commerce', 'e-commerce.html', 'E-commerce'], ['sistemas-internos', 'sistemas-internos.html', 'Sistemas internos'],
    ['xsports-tv', 'xsports-tv.html', 'Xsports e TV'], ['campanhas-redes', 'campanhas-redes.html', 'Campanhas e redes'],
    ['projetos-web', 'projetos-web.html', 'Projetos web'],
    ['stack-contato', 'stack-contato.html', 'Stack e contato']
  ];
  // Subpáginas: [nome curto, arquivo, título, página principal, numeração]
  var SUBS = [
    ['banners', 'e-commerce-banners.html', 'Banners da home', 'e-commerce', '02.1'],
    ['conteudos', 'e-commerce-conteudos.html', 'Conteúdos ilustrativos', 'e-commerce', '02.2'],
    ['stories', 'campanhas-stories.html', 'Stories', 'campanhas-redes', '05.1']
  ];
  var INTRO = '.gabriel {\n  design: figma;\n  codigo: html css js;\n  entrega: producao;\n}';
  var THEMES = { claro: '#E2E2E0', escuro: '#0F0F0F', papel: '#F4EFE6' };
  var BLOCKS = 'main .stats>div, main .btn, main .card, main .module, main .tag, main .logos-group>div';
  var HEADS = 'main h1, main h2';
  if (!isOff('terminal')) initTerminal();

  function initTerminal() {
    var wide = matchMedia('(min-width:701px)');
    var isMobile = function () { return !wide.matches; };
    var clamp = function (v, a, b) { return Math.max(a, Math.min(b, v)); };
    var el = function (tag, cls, txt) { var n = document.createElement(tag); if (cls) n.className = cls; if (txt != null) n.textContent = txt; return n; };
    var link = function (href, text, ext) { var a = el('a', '', text); a.href = href; if (ext) { a.target = '_blank'; a.rel = 'noopener'; } return a; };

    // — DOM —
    var pill = el('button', 'term-pill'); pill.type = 'button';
    pill.setAttribute('aria-expanded', 'false'); pill.setAttribute('aria-controls', 'term');
    pill.innerHTML = '<span aria-hidden="true">›_</span> terminal';
    var dock = el('div', 'term-dock');
    var term = el('section', 'term'); term.id = 'term'; term.setAttribute('role', 'region'); term.setAttribute('aria-label', 'Terminal');
    var bar = el('div', 'term-bar');
    var grip = el('span', 'term-grip'); grip.setAttribute('aria-hidden', 'true');
    var dots = el('span', 'term-dots'); dots.setAttribute('aria-hidden', 'true'); dots.innerHTML = '<i></i><i></i><i></i>';
    var xBtn = el('button', 'term-x', '×'); xBtn.type = 'button'; xBtn.setAttribute('aria-label', 'Fechar terminal');
    bar.appendChild(grip); bar.appendChild(dots); bar.appendChild(xBtn);
    var body = el('div', 'term-body');
    var scroll = el('div', 'term-scroll');
    var intro = el('pre', 'term-intro'); intro.setAttribute('aria-hidden', 'true');
    var ghost = el('span', 'term-ghost', INTRO), live = el('span', 'term-live');
    intro.appendChild(ghost); intro.appendChild(live);
    var out = el('div', 'term-out'); out.setAttribute('role', 'log'); out.setAttribute('aria-live', 'polite');
    scroll.appendChild(intro); scroll.appendChild(out);
    var row = el('form', 'term-row'); row.setAttribute('autocomplete', 'off');
    var prompt = el('span', 'term-prompt', '>'); prompt.setAttribute('aria-hidden', 'true');
    var caret = el('span', 'term-caret'); caret.setAttribute('aria-hidden', 'true');
    var input = el('input', 'term-input'); input.type = 'text'; input.setAttribute('aria-label', 'Comando do terminal'); input.placeholder = 'digite help';
    input.setAttribute('autocapitalize', 'none'); input.setAttribute('autocorrect', 'off'); input.setAttribute('autocomplete', 'off');
    input.setAttribute('spellcheck', 'false'); input.setAttribute('enterkeyhint', 'send');
    row.appendChild(prompt); row.appendChild(caret); row.appendChild(input);
    body.appendChild(scroll); body.appendChild(row);
    term.appendChild(bar); term.appendChild(body); dock.appendChild(term);
    document.body.appendChild(pill); document.body.appendChild(dock);

    // — Abrir / fechar / posição —
    var opened = false, pos = null, kb = 0;
    var animatedUI = function () { return !state.user && !state.reduce; };
    function layout() {                                           // um único lugar escreve o transform do dock
      if (isMobile()) dock.style.transform = kb > 40 ? 'translate3d(0,' + (-kb) + 'px,0)' : '';
      else if (pos) dock.style.transform = 'translate3d(' + Math.round(pos.x) + 'px,' + Math.round(pos.y) + 'px,0)';
    }
    function clampPos(p) {
      return { x: clamp(p.x, 0, Math.max(0, innerWidth - term.offsetWidth)), y: clamp(p.y, 0, Math.max(0, innerHeight - 56)) };
    }
    function defaultPos() {                                       // longe do rosto: parede vazia na home, canto nas demais
      var w = term.offsetWidth, h = term.offsetHeight;
      if (band && matchMedia('(min-width:1100px)').matches) {
        var r = (document.querySelector('.hero-stage') || band).getBoundingClientRect();
        var Wi = Math.max(r.width, r.height * 2.1413);            // largura renderizada da foto (cover)
        var headLeft = r.right - 0.12 * Wi;                       // borda esquerda da cabeça (88% da foto)
        return { x: headLeft - 36 - w, y: Math.max(r.top, 0) + 16 };
      }
      return { x: innerWidth - w - 24, y: innerHeight - h - 84 };
    }
    function open(focus) {
      if (!opened) {
        opened = true;
        if (!isMobile()) { pos = clampPos(pos || defaultPos()); layout(); }
        term.classList.add('is-open');
        pill.setAttribute('aria-expanded', 'true');
        if (!typed) typeIntro(isMobile() || band ? 0 : 250);
      }
      if (focus) { input.focus({ preventScroll: true }); scroll.scrollTop = scroll.scrollHeight; }
    }
    function close(returnFocus) {
      if (!opened) return;
      opened = false;
      var had = term.contains(document.activeElement);
      if (had) input.blur();
      term.classList.remove('is-open', 'is-dragging');
      term.style.transform = '';
      pill.setAttribute('aria-expanded', 'false');
      if (had && returnFocus) pill.focus({ preventScroll: true });
    }
    var toggle = function (focus) { if (opened) close(true); else open(focus); };
    pill.addEventListener('click', function () { toggle(true); });
    xBtn.addEventListener('click', function () { close(true); });

    // — Arrastar: gaveta (celular) e janela (desktop) —
    var drag = null;
    bar.addEventListener('pointerdown', function (e) {
      if (e.button > 0 || (e.target.closest && e.target.closest('button')) || drag) return;
      var mob = isMobile();
      drag = { id: e.pointerId, mob: mob, x0: e.clientX, y0: e.clientY, px: pos ? pos.x : 0, py: pos ? pos.y : 0, dy: 0, s: [{ y: e.clientY, t: performance.now() }] };
      try { bar.setPointerCapture(e.pointerId); } catch (err) {}
      if (mob) term.classList.add('is-dragging');
      else bar.style.cursor = 'grabbing';
    });
    bar.addEventListener('pointermove', function (e) {
      if (!drag || e.pointerId !== drag.id) return;
      if (drag.mob) {
        var dy = e.clientY - drag.y0;
        drag.dy = dy;
        term.style.transform = 'translate3d(0,' + (dy < 0 ? dy * 0.15 : dy) + 'px,0)';   // para cima: resistência
        var now = performance.now();
        drag.s.push({ y: e.clientY, t: now });
        while (drag.s.length > 2 && now - drag.s[0].t > 100) drag.s.shift();
      } else {
        pos = clampPos({ x: drag.px + e.clientX - drag.x0, y: drag.py + e.clientY - drag.y0 });
        layout();
      }
    });
    function endDrag(e) {
      if (!drag || e.pointerId !== drag.id) return;
      var d = drag; drag = null;
      bar.style.cursor = '';
      if (!d.mob) return;
      term.classList.remove('is-dragging');
      void term.offsetHeight;                                     // religa a transição a partir da posição atual
      var a = d.s[0], b = d.s[d.s.length - 1], v = (b.y - a.y) / Math.max(16, b.t - a.t);   // px/ms
      if (d.dy > 0 && (d.dy > term.offsetHeight * 0.4 || v > 0.11)) close(true);
      else term.style.transform = '';
    }
    bar.addEventListener('pointerup', endDrag);
    bar.addEventListener('pointercancel', endDrag);

    // — Teclado virtual: a gaveta sobe junto (visualViewport) —
    var vv = window.visualViewport;
    function fit() {
      if (vv) {
        kb = Math.max(0, innerHeight - vv.height - vv.offsetTop);
        root.style.setProperty('--vvh', vv.height + 'px');
      }
      layout();
      if (opened && document.activeElement === input) scroll.scrollTop = scroll.scrollHeight;
    }
    if (vv) { vv.addEventListener('resize', fit); vv.addEventListener('scroll', fit); }
    window.addEventListener('resize', function () {
      if (!isMobile() && pos) { pos = clampPos(pos); }
      fit();
    });
    (wide.addEventListener ? wide.addEventListener.bind(wide, 'change') : wide.addListener.bind(wide))(function () {
      term.style.transform = ''; dock.style.transform = '';
      if (!isMobile() && opened) { pos = clampPos(pos || defaultPos()); }
      layout();
    });

    // — Digitação da introdução: uma vez, em ritmo humano —
    var typed = false;
    function typeIntro(delay) {
      typed = true;
      var finish = function () {
        live.textContent = INTRO;
        var nudge = band && !opened && canMove();
        if (nudge) { pill.classList.add('is-nudge'); pill.addEventListener('animationend', function () { pill.classList.remove('is-nudge'); }, { once: true }); }
      };
      if (isOff('code') || !canMove()) { live.textContent = INTRO; return; }  // já escrito
      var i = 0;
      var step = function () {
        if (!canMove()) { live.textContent = INTRO; return; }      // pausou ou movimento reduzido no meio: já escrito
        i++;
        live.textContent = INTRO.slice(0, i);
        if (i >= INTRO.length) { finish(); return; }
        var c = INTRO.charAt(i - 1), d = 30 + Math.random() * 60;   // 30–90 ms por caractere
        if (c === '\n') d += 200; else if (c === '{' || c === ';') d += 90; else if (c === ' ') d -= 10;
        setTimeout(step, d);
      };
      setTimeout(step, delay === 0 ? 1200 : delay);
    }

    // — Saída —
    var hist = [], hi = 0;
    function line(content, cls) {
      var d = el('div', cls || '');
      if (typeof content === 'string') d.textContent = content; else d.appendChild(content);
      out.appendChild(d);
      scroll.scrollTop = scroll.scrollHeight;
      return d;
    }
    function mixed(parts) {                                        // texto e links na mesma linha
      var d = document.createDocumentFragment();
      parts.forEach(function (p) { d.appendChild(typeof p === 'string' ? document.createTextNode(p) : p); });
      return d;
    }
    var norm = function (s) { return s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/\s+/g, ' ').trim(); };
    var curFile = function () { return location.pathname.split('/').pop() || 'index.html'; };

    // — Tema —
    function setTheme(t) {
      var apply = function () {
        root.setAttribute('data-theme', t);
        var m = document.querySelector('meta[name="theme-color"]');
        if (m) m.setAttribute('content', THEMES[t]);
        try { localStorage.setItem('theme', t); } catch (err) {}
      };
      if (!animatedUI()) { apply(); return; }                      // sem animação: troca seca
      if (document.startViewTransition) {
        root.classList.add('vt-theme');
        var vt = document.startViewTransition(apply);
        var done = function () { root.classList.remove('vt-theme'); };
        vt.finished.then(done, done);
      } else {
        root.classList.add('theme-anim'); apply();
        setTimeout(function () { root.classList.remove('theme-anim'); }, 450);
      }
    }

    // — Desmontar / montar —
    var mode = null, scriptCache = {}, physP = null, faded = [], fadeBtn = null;
    var assetUrl = function (p) { return new URL(p, scriptSrc || location.href).href; };
    function loadScript(rel) {
      if (scriptCache[rel]) return scriptCache[rel];
      return (scriptCache[rel] = new Promise(function (ok, fail) {
        var s = document.createElement('script');
        s.src = assetUrl(rel); s.async = true;
        s.onload = ok; s.onerror = function () { delete scriptCache[rel]; s.remove(); fail(new Error(rel)); };
        document.head.appendChild(s);
      }));
    }
    function loadPhysics() {                                        // uma vez só: a promise fica guardada
      if (physP) return physP;
      physP = loadScript('vendor/matter.min.js').then(function () { return loadScript('desmontar.js'); }).then(function () {
        if (!window.PortfolioPhysics) throw new Error('physics');
        return window.PortfolioPhysics;
      });
      physP.catch(function () { physP = null; });
      return physP;
    }
    function fadeTargets() {                                       // header, cada seção, rodapé
      var t = [], hd = document.querySelector('.site-header'), mainEl = document.querySelector('main'), ft = document.querySelector('footer');
      if (hd) t.push(hd);
      if (mainEl) [].forEach.call(mainEl.children, function (c) {
        var secs = [].filter.call(c.children, function (x) { return x.tagName === 'SECTION'; });
        if (secs.length > 1) t.push.apply(t, secs); else t.push(c);
      });
      if (ft) t.push(ft);
      return t;
    }
    function fadeOut() {
      faded = fadeTargets();
      faded.forEach(function (n, i) { n.style.setProperty('--fd', (i * 0.06) + 's'); n.classList.add('debris-fading'); });
      void document.body.offsetHeight;
      faded.forEach(function (n) { n.classList.add('debris-dim'); });
      fadeBtn = el('button', 'remount-btn', 'Remontar'); fadeBtn.type = 'button';
      fadeBtn.addEventListener('click', fadeIn);
      document.body.appendChild(fadeBtn);
    }
    function fadeIn() {
      var list = faded;
      faded = [];
      list.forEach(function (n, i) { n.style.setProperty('--fd', (i * 0.06) + 's'); n.classList.remove('debris-dim'); });
      setTimeout(function () { list.forEach(function (n) { n.classList.remove('debris-fading'); n.style.removeProperty('--fd'); }); }, list.length * 60 + 450);
      if (fadeBtn) { fadeBtn.remove(); fadeBtn = null; }
      if (mode === 'fade') mode = null;
    }
    function desmontar() {
      if (mode) { line(mode === 'loading' ? 'um instante…' : 'já está desmontado. digite montar.'); return; }
      if (!animatedUI()) {                                         // sem física: só esmaece
        mode = 'fade'; fadeOut();
        line('blocos esmaecidos. digite montar para voltar.');
        return;
      }
      mode = 'loading';
      line('desmontando… arraste e arremesse os blocos. digite montar para voltar.');
      loadPhysics().then(function (P) {
        var ok = P.start({ onEnd: function () { mode = null; line('tudo no lugar.'); } });
        if (!ok) { mode = null; line('não há blocos visíveis para desmontar aqui.'); return; }
        mode = 'phys';
        if (isMobile()) close(false);                              // a gaveta sai da frente; a pílula continua ao alcance
      }).catch(function () { mode = null; line('não deu para desmontar agora'); });
    }
    function montar() {
      if (mode === 'phys' && window.PortfolioPhysics) window.PortfolioPhysics.stop();
      else if (mode === 'fade') { fadeIn(); line('tudo no lugar.'); }
      else if (mode === 'loading') line('um instante…');
      else line('nada está desmontado.');
    }

    // — Comandos —
    var shortcutOn = true;
    try { shortcutOn = localStorage.getItem('term-shortcut') !== 'off'; } catch (err) {}
    var HELP = [
      'comandos:',
      '  help           esta lista',
      '  ls             mostra as páginas e subpáginas',
      '  cd <pagina>    abre uma página ou subpágina (cd banners, cd stories)',
      '  whoami         quem é o Gabriel',
      '  contato        e-mail, telefone e redes',
      '  cv             baixa o currículo',
      '  tema <claro|escuro|papel>',
      '  desmontar      derruba os blocos da página',
      '  montar         põe tudo de volta',
      '  atalho on|off  digitar em qualquer tecla abre o terminal',
      '  clear          limpa a tela',
      '  exit           fecha o terminal'
    ].join('\n');

    function findPage(arg) {
      var a = arg.replace(/^\.?\/+/, '').replace(/\.html$/, '').replace(/\/+$/, '').replace(/ /g, '-');
      if (a === '..') { var here = SUBS.filter(function (s) { return s[1] === curFile(); })[0]; if (here) return PAGES.filter(function (p) { return p[0] === here[3]; })[0]; }
      if (a === '' || a === '..' || a === '~' || a === '.') return PAGES[0];
      var hit = null;
      SUBS.forEach(function (s) {
        var t = norm(s[2]).replace(/ /g, '-');
        if (!hit && (a === s[0] || a === t || a === s[4] || a === s[3] + '/' + s[0] || a === s[1].replace(/\.html$/, ''))) hit = s;
      });
      if (hit) return hit;
      PAGES.forEach(function (p, i) {
        var n = ('0' + i).slice(-2), t = norm(p[2]).replace(/ /g, '-');
        if (!hit && (a === p[0] || a === t || a === n || a === String(i))) hit = p;
      });
      if (!hit && a.length >= 3) PAGES.concat(SUBS).forEach(function (p) { if (!hit && p[0].indexOf(a) === 0) hit = p; });
      return hit;
    }

    function run(raw) {
      var shown = raw.trim();
      line('> ' + shown, 'echo');
      var cmd = norm(raw);
      if (!cmd) return;
      if (hist[hist.length - 1] !== shown) hist.push(shown);
      hi = hist.length;
      var parts = cmd.split(' '), name = parts[0], arg = parts.slice(1).join(' ');

      if (cmd === 'sudo contratar gabriel') {
        line('[sudo] senha de recrutador: ********');
        line('acesso concedido. ótima decisão.');
        line(mixed(['→ ', link('stack-contato.html', 'stack-contato')]));
        return;
      }
      if (/^sudo rm -rf( \/\*?| ~)?$/.test(cmd)) {
        line('Boa tentativa... brincadeira. Lá vai.');
        desmontar();
        return;
      }
      switch (name) {
        case 'help': case 'ajuda': case '?': line(HELP); break;
        case 'ls':
          line(PAGES.map(function (p, i) {
            var out = ('0' + i).slice(-2) + '  ' + p[0] + (p[1] === curFile() ? '   ← você está aqui' : '');
            var kids = SUBS.filter(function (s) { return s[3] === p[0]; });
            kids.forEach(function (s, k) { out += '\n    ' + (k === kids.length - 1 ? '└ ' : '├ ') + s[4] + '  ' + s[0] + (s[1] === curFile() ? '   ← você está aqui' : ''); });
            return out;
          }).join('\n'));
          break;
        case 'cd': {
          var p = findPage(arg);
          if (!p) { line('cd: página não encontrada: ' + arg + '. digite ls.'); break; }
          if (p[1] === curFile()) { line('você já está em ' + p[0] + '.'); break; }
          line('abrindo ' + p[0] + '…');
          setTimeout(function () { location.href = p[1]; }, 160);
          break;
        }
        case 'whoami':
          line('Gabriel Dias\nUI/UX Designer & Front-end Developer\n6 anos na Kalunga · São Paulo');
          break;
        case 'contato':
          line(mixed(['e-mail    ', link('mailto:gabrieldias1968@gmail.com', 'gabrieldias1968@gmail.com')]));
          line(mixed(['telefone  ', link('tel:+5511964562656', '(11) 96456-2656')]));
          line(mixed(['linkedin  ', link('https://www.linkedin.com/in/gabriel-dias-951468203/', 'gabriel-dias-951468203', true)]));
          line(mixed(['behance   ', link('https://www.behance.net/gabrieldias98', 'gabrieldias98', true)]));
          break;
        case 'cv': {
          line('baixando Curriculo_Gabriel_Dias.pdf…');
          var a = link('assets/Curriculo_Gabriel_Dias.pdf', ''); a.setAttribute('download', ''); a.style.display = 'none';
          document.body.appendChild(a); a.click(); a.remove();
          break;
        }
        case 'tema': {
          if (!arg || !THEMES[arg]) {
            line('tema atual: ' + (root.getAttribute('data-theme') || 'claro') + '\nuso: tema claro | escuro | papel');
            break;
          }
          setTheme(arg); line('tema ' + arg + '.');
          break;
        }
        case 'atalho': {
          if (arg !== 'on' && arg !== 'off') { line('atalho: ' + (shortcutOn ? 'on' : 'off') + '\nuso: atalho on | atalho off'); break; }
          shortcutOn = arg === 'on';
          try { localStorage.setItem('term-shortcut', arg); } catch (err) {}
          line(shortcutOn ? 'atalho on: qualquer tecla abre o terminal.' : 'atalho off: só a crase (`) abre o terminal.');
          break;
        }
        case 'desmontar': desmontar(); break;
        case 'montar': montar(); break;
        case 'clear': case 'limpar': out.textContent = ''; scroll.scrollTop = 0; break;
        case 'exit': case 'sair': close(true); break;
        default: line('comando não encontrado: ' + shown + '. digite help.');
      }
    }

    row.addEventListener('submit', function (e) { e.preventDefault(); var v = input.value; input.value = ''; run(v); });
    input.addEventListener('keydown', function (e) {
      if (e.isComposing || e.key === 'Dead') return;
      if (e.key === 'ArrowUp') {
        if (!hist.length) return;
        e.preventDefault(); hi = Math.max(0, hi - 1); input.value = hist[hi];
        var n = input.value.length; setTimeout(function () { input.setSelectionRange(n, n); }, 0);
      } else if (e.key === 'ArrowDown') {
        if (!hist.length) return;
        e.preventDefault(); hi = Math.min(hist.length, hi + 1); input.value = hi >= hist.length ? '' : hist[hi];
      }
    });
    input.addEventListener('focus', function () { setTimeout(fit, 0); });

    // Esc dentro do terminal fecha só o terminal (nada de navegar entre páginas)
    term.addEventListener('keydown', function (e) {
      if (e.key !== 'Escape' || e.isComposing) return;
      e.preventDefault(); e.stopPropagation(); close(true);
    });

    // Crase (`): abre/fecha. Ignora tecla morta e composição, para os acentos digitados no campo não fecharem nada.
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Dead' || e.isComposing || e.altKey || e.ctrlKey || e.metaKey) return;
      var t = e.target;
      var field = t && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName));
      if (!field && shortcutOn && !isMobile() && e.key && e.key.length === 1 && e.key !== ' ' && e.key !== '`' && !e.repeat
          && !document.querySelector('dialog[open]')) {                // digitar em qualquer tecla: abre e já escreve o caractere
        e.preventDefault();
        open(true);
        input.value = e.key;
        return;
      }
      if (field) { if (t !== input || e.key !== '`') return; }      // no campo do terminal só o caractere ` fecha
      else if (e.code !== 'Backquote' && e.key !== '`') return;     // fora de campos: a tecla física Backquote
      if (document.querySelector('dialog[open]')) return;
      e.preventDefault();
      toggle(true);
    });

    // Estado inicial: no desktop da home a janela já nasce aberta; nas demais páginas, fechada
    if (band) {                                                    // home: escreve ao carregar (no celular, com a gaveta fechada)
      if (matchMedia('(min-width:1100px)').matches) requestAnimationFrame(function () { open(false); });   // abaixo disso a foto fica embaixo do texto: sem parede livre
      typeIntro(0);
    }
    fit();
  }

  // ─── Só na home ───────────────────────────────────────────────────────────
  if (!band) return;

  // — Foto que segue o mouse: só horizontal, ≤ 8px, só ≥1100px com mouse (mantém a linha parede/chão sob a faixa) —
  var photo = document.querySelector('.hero-photo img');
  var fine = matchMedia('(hover: hover) and (pointer: fine) and (min-width: 1100px)');
  var MAX = 8, tx = 0, cx = 0, raf = 0;
  function draw() {
    raf = 0;
    cx += (tx - cx) * 0.08;
    if (Math.abs(tx - cx) < 0.05) cx = tx; else if (canMove()) raf = requestAnimationFrame(draw);
    photo.style.transform = 'translate3d(' + cx.toFixed(2) + 'px,0,0) scale(1.04)';
  }
  function kick() { if (!raf && canMove()) raf = requestAnimationFrame(draw); }
  function syncParallax() {
    if (!photo) return;
    if (!canMove()) { if (raf) { cancelAnimationFrame(raf); raf = 0; } }
    else if (cx !== tx) kick();                              // retoma só se havia movimento pendente
  }
  if (photo && !isOff('parallax')) {
    band.addEventListener('pointermove', function (e) {
      if (e.pointerType !== 'mouse' || !fine.matches || !canMove()) return;
      tx = -((e.clientX / innerWidth) - 0.5) * 2 * MAX;
      kick();
    }, { passive: true });
    band.addEventListener('pointerleave', function () { tx = 0; kick(); });
  }
})();

// Vitrine → subpágina: o título da vitrine vira o título da subpágina na transição (só Chrome/Edge/Safari recentes).
document.addEventListener('click', function (e) {
  var a = e.target.closest && e.target.closest('a.vall');
  if (!a) return;
  var h = a.closest('.main'); h = h && h.querySelector('h2');
  if (h) h.style.viewTransitionName = 'sub-title';
});
