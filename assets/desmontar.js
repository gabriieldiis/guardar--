// Portfólio Gabriel Dias — comando `desmontar` do terminal: derruba a PÁGINA INTEIRA.
// Carregado sob demanda por site.js (junto com vendor/matter.min.js); nunca no carregamento da página.
// Fluxo: trava a rolagem e guarda a posição → percorre o documento e separa "átomos" EXCLUSIVOS (nenhum é ancestral
//   ou descendente de outro) → cada corpo é limitado a 45% da largura e 40% da altura da tela, e o conjunto cabe num
//   orçamento de área → cópias fixas, com z-index pelo tamanho (maiores embaixo), encolhem ~250ms e caem; os de fora
//   da tela "chovem" do topo, em x distribuídos e sem sobreposição → arrastar/arremessar → `montar` devolve tudo.
// Modo de desenvolvimento (registra corpos e seletores no console): abra a página com ?dev ou localStorage.dev = "1".
(function () {
  'use strict';
  var M = window.Matter;
  if (!M) return;
  var Engine = M.Engine, Bodies = M.Bodies, Body = M.Body, Composite = M.Composite, Constraint = M.Constraint, Sleeping = M.Sleeping;

  var EASE = 'cubic-bezier(0.23,1,0.32,1)';
  var RAIN_GAP = 60;                       // ms entre um bloco e o próximo na chuva
  var SHRINK_MS = 250;                     // encolher antes de cair
  var MAX_W = 0.45, MAX_H = 0.40;          // tamanho máximo de um corpo, em fração da tela
  var FILL = 0.42, FILL_M = 0.38;                         // fração do chão que a pilha pode ocupar (garante que tudo cabe à vista)
  var S = null;                            // sessão atual (null = montado)
  var onEndCb = null;
  var DEV = /[?&]dev(=|&|$)/.test(location.search) || (function () { try { return localStorage.getItem('dev') === '1'; } catch (e) { return false; } })();

  var clamp = function (v, a, b) { return Math.max(a, Math.min(b, v)); };
  var mobile = function () { return innerWidth <= 700; };
  var label = function (el) {
    var c = (typeof el.className === 'string' ? el.className : '').trim().split(/\s+/).filter(Boolean).slice(0, 2).join('.');
    return el.tagName.toLowerCase() + (el.id ? '#' + el.id : '') + (c ? '.' + c : '');
  };
  var rectOf = function (l, t, w, h) { return { left: l, top: t, width: w, height: h, right: l + w, bottom: t + h }; };

  // ── o que é um "átomo" ────────────────────────────────────────────────────
  var SKIP = '.term, .term-dock, .term-pill, #debris-layer, .remount-btn, .menu, .grain, script, style, noscript, dialog, template';
  var ATOM = '.module, .card, .tag, .chip, .gal:not(.gal-free), .phones, .shot, .list-panel, .pager a, .hero-photo, .tv-strip, .stats>div, .logos-group>div';
  var INLINE = { A: 1, SPAN: 1, EM: 1, STRONG: 1, B: 1, I: 1, BR: 1, TIME: 1, SMALL: 1, CODE: 1, IMG: 1, PICTURE: 1, SOURCE: 1, BUTTON: 1, LABEL: 1, SUP: 1, SUB: 1 };
  var SVGNS = 'http://www.w3.org/2000/svg';

  function leafish(el) {                   // só tem filhos "em linha" (texto, links, svg, imagem)
    var all = el.querySelectorAll('*');
    for (var i = 0; i < all.length; i++) if (!INLINE[all[i].tagName] && all[i].namespaceURI !== SVGNS) return false;
    return true;
  }
  function visible(el) {
    var cs = getComputedStyle(el);
    return cs.display !== 'none' && cs.visibility !== 'hidden' && parseFloat(cs.opacity) >= 0.3;
  }
  function hasContent(el) {
    if (el.querySelector('img,svg,picture,video,canvas')) return true;
    return (el.textContent || '').trim().length > 0;
  }
  function boxed(el) {                     // desenha algo além do texto (fundo, borda, mídia)?
    var cs = getComputedStyle(el);
    return cs.backgroundImage !== 'none' || !/^rgba\(0, 0, 0, 0\)|transparent$/.test(cs.backgroundColor) ||
      parseFloat(cs.borderTopWidth) + parseFloat(cs.borderBottomWidth) + parseFloat(cs.borderLeftWidth) + parseFloat(cs.borderRightWidth) > 0 ||
      !!el.querySelector('img,svg,picture,video');
  }

  // retângulo VISUAL do elemento: o corpo precisa ter exatamente o tamanho do que se vê
  function visualRect(el, r) {
    if (el.matches(ATOM) || boxed(el)) return { rect: r, tight: false };
    var cs = getComputedStyle(el), i, u = null;
    var add = function (b) {
      if (b.width < 1 && b.height < 1) return;
      u = u ? { l: Math.min(u.l, b.left), t: Math.min(u.t, b.top), r: Math.max(u.r, b.right), b: Math.max(u.b, b.bottom) } : { l: b.left, t: b.top, r: b.right, b: b.bottom };
    };
    var kids = el.querySelectorAll('*');
    for (i = 0; i < kids.length; i++) if (boxed(kids[i]) || kids[i].matches('.brand')) return { rect: r, tight: false };   // filho com caixa: usa o elemento
    var rg = document.createRange();
    rg.selectNodeContents(el);
    [].forEach.call(rg.getClientRects(), add);
    for (i = 0; i < kids.length; i++) add(kids[i].getBoundingClientRect());
    if (!u) return { rect: r, tight: false };
    var flexy = /flex|grid/.test(cs.display);
    var left = u.l, width = Math.min(r.width, Math.ceil(u.r - u.l) + 1);
    if (flexy) return { rect: rectOf(left, u.t, width, Math.min(r.height, u.b - u.t)), tight: 'flex' };   // contêiner flex: só o conteúdo, sem o padding
    return { rect: rectOf(left, r.top, width, r.height), tight: true };   // texto: largura justa, altura da linha mantida
  }

  // ── cópia fiel: estilos computados curados + pseudo-elementos materializados ─
  var PROPS = ['display', 'position', 'top', 'right', 'bottom', 'left', 'float',
    'flex-direction', 'flex-wrap', 'flex-grow', 'flex-shrink', 'flex-basis', 'justify-content', 'align-items', 'align-self', 'align-content', 'order',
    'grid-template-columns', 'grid-template-rows', 'grid-column', 'grid-row', 'gap', 'row-gap', 'column-gap', 'justify-items', 'justify-self',
    'margin-top', 'margin-right', 'margin-bottom', 'margin-left', 'padding-top', 'padding-right', 'padding-bottom', 'padding-left',
    'width', 'height', 'min-width', 'min-height', 'max-width', 'max-height', 'box-sizing', 'aspect-ratio', 'overflow', 'object-fit', 'object-position',
    'border-top-width', 'border-right-width', 'border-bottom-width', 'border-left-width', 'border-top-style', 'border-right-style', 'border-bottom-style', 'border-left-style',
    'border-top-color', 'border-right-color', 'border-bottom-color', 'border-left-color', 'border-top-left-radius', 'border-top-right-radius', 'border-bottom-right-radius', 'border-bottom-left-radius',
    'background-color', 'background-image', 'background-size', 'background-position', 'background-repeat', 'opacity', 'filter', 'mix-blend-mode', 'transform', 'transform-origin',
    '-webkit-mask-image', 'mask-image', 'box-shadow',
    'color', 'font-family', 'font-size', 'font-weight', 'font-style', 'font-variant-numeric', 'line-height', 'letter-spacing', 'text-transform', 'text-align', 'text-decoration-line', 'text-decoration-color', 'text-underline-offset',
    'text-wrap', 'white-space', 'word-break', 'overflow-wrap', 'hyphens', 'vertical-align', 'list-style-type', 'fill', 'stroke', 'stroke-width', 'clip-path'];
  // (z-index e visibility ficam de fora de propósito: a camada vem do tamanho e a cópia é sempre visível)

  function copyStyle(src, dst, pseudo) {
    var cs = getComputedStyle(src, pseudo || null), st = dst.style;
    for (var i = 0; i < PROPS.length; i++) {
      var v = cs.getPropertyValue(PROPS[i]);
      if (v) st.setProperty(PROPS[i], v);
    }
    st.setProperty('transition', 'none');
    st.setProperty('animation', 'none');
  }
  function pseudoNode(src, which) {                    // ::before/::after com conteúdo vira um <span> real
    var cs = getComputedStyle(src, which);
    var c = cs.content;
    if (!c || c === 'none' || c === 'normal' || cs.display === 'none') return null;
    var n = document.createElement('span');
    copyStyle(src, n, which);
    var m = /^"(.*)"$/.exec(c);
    if (m && m[1]) n.textContent = m[1].replace(/\\(.)/g, '$1');
    return n;
  }
  function inline(src, dst) {
    if (src.nodeType !== 1) return;
    copyStyle(src, dst);
    var b = pseudoNode(src, '::before'), a = pseudoNode(src, '::after');
    var sc = src.children, dc = dst.children, i;
    for (i = 0; i < sc.length; i++) if (dc[i]) inline(sc[i], dc[i]);
    if (b) dst.insertBefore(b, dst.firstChild);
    if (a) dst.appendChild(a);
  }
  // cor de fundo "de verdade" por trás do elemento (a do ancestral opaco mais próximo): texto claro de seção escura
  // não pode cair invisível sobre a parede clara, então a cópia leva esse fundo consigo
  function ctxBg(el) {
    for (var n = el; n && n.nodeType === 1; n = n.parentElement) {
      var c = getComputedStyle(n).backgroundColor, m = /rgba?\((\d+), (\d+), (\d+)(?:, ([\d.]+))?\)/.exec(c);
      if (m && (m[4] === undefined || parseFloat(m[4]) > 0.9)) return c;
    }
    return getComputedStyle(document.body).backgroundColor;
  }
  function cloneBlock(el, r, tight) {
    var c = el.cloneNode(true), disp = getComputedStyle(el).display;
    inline(el, c);
    [].forEach.call(c.querySelectorAll('[id]'), function (n) { n.removeAttribute('id'); });
    [].forEach.call(c.querySelectorAll('a,button'), function (a) { a.removeAttribute('href'); a.tabIndex = -1; });
    [].forEach.call(c.querySelectorAll('img'), function (i) { i.removeAttribute('loading'); i.draggable = false; });
    ['id', 'href', 'tabindex', 'class'].forEach(function (a) { c.removeAttribute(a); });
    c.className = 'debris';
    c.setAttribute('aria-hidden', 'true');
    var st = c.style;
    st.setProperty('position', 'absolute'); st.setProperty('left', '0'); st.setProperty('top', '0'); st.setProperty('right', 'auto'); st.setProperty('bottom', 'auto');
    st.setProperty('margin', '0'); st.setProperty('width', r.width + 'px'); st.setProperty('height', r.height + 'px');
    st.setProperty('min-width', '0'); st.setProperty('max-width', 'none'); st.setProperty('min-height', '0'); st.setProperty('max-height', 'none');
    st.setProperty('box-sizing', 'border-box'); st.setProperty('opacity', '1');
    st.setProperty('display', disp === 'inline' ? 'block' : (/flex|grid/.test(disp) ? disp : (tight ? 'block' : disp)));
    st.setProperty('transform', 'none');
    st.setProperty('transform-origin', '50% 50%');                   // o copiado vem em px do tamanho ORIGINAL e deslocaria a rotação
    if (!boxed(el)) st.setProperty('background-color', ctxBg(el));
    if (tight) { st.setProperty('padding-left', '0'); st.setProperty('padding-right', '0'); st.setProperty('text-align', 'left'); }
    if (tight === 'flex') { st.setProperty('padding-top', '0'); st.setProperty('padding-bottom', '0'); st.setProperty('align-items', 'flex-start'); }
    st.setProperty('pointer-events', 'auto'); st.setProperty('touch-action', 'none');
    if (el.matches('.hero-photo')) {                                // a foto vira um "retrato" com borda fina
      st.setProperty('box-shadow', '0 0 0 1px rgba(242,242,239,.55), 0 0 0 2px rgba(17,17,17,.55), 0 10px 24px rgba(0,0,0,.28)');
      st.setProperty('overflow', 'hidden');
    }
    return c;
  }
  function cloneWord(w) {
    var c = document.createElement('span');
    c.className = 'debris';
    c.setAttribute('aria-hidden', 'true');
    c.textContent = w.word;
    var cs = w.style;
    c.style.cssText = 'position:absolute;left:0;top:0;margin:0;display:inline-block;white-space:pre;pointer-events:auto;touch-action:none;'
      + 'font-family:' + cs.fontFamily + ';font-size:' + cs.fontSize + ';font-weight:' + cs.fontWeight + ';font-style:' + cs.fontStyle
      + ';letter-spacing:' + cs.letterSpacing + ';color:' + cs.color + ';background-color:' + w.bg + ';line-height:' + w.rect.height + 'px;'
      + 'width:' + w.rect.width + 'px;height:' + w.rect.height + 'px';
    return c;
  }

  // ── coleta: percorre o documento; seleção EXCLUSIVA (Set) ──────────────────
  function wordsOf(h) {
    var out = [], walker = document.createTreeWalker(h, NodeFilter.SHOW_TEXT), node;
    while ((node = walker.nextNode())) {
      var re = /\S+/g, m;
      while ((m = re.exec(node.nodeValue))) {
        var range = document.createRange();
        range.setStart(node, m.index);
        range.setEnd(node, m.index + m[0].length);
        var r = range.getBoundingClientRect();
        if (r.width < 4 || r.height < 4) continue;
        out.push({ word: m[0], range: range, style: getComputedStyle(node.parentElement), rect: r, bg: ctxBg(h) });
      }
    }
    return out;
  }

  function collect(chosen) {
    var atoms = [];
    function claim(el) {                                            // nenhum ancestral nem descendente já escolhido
      var ok = true;
      chosen.forEach(function (c) { if (c !== el && (c.contains(el) || el.contains(c))) ok = false; });
      if (ok) chosen.add(el);
      return ok;
    }
    function add(a) { if (!claim(a.el)) return; a.top = a.rect.top; atoms.push(a); }
    function walk(el) {
      if (el.nodeType !== 1 || el.matches(SKIP) || !visible(el)) return;
      var r = el.getBoundingClientRect();
      if (/^H[12]$/.test(el.tagName)) {                              // título: palavra a palavra
        var ws = wordsOf(el);
        if (ws.length) add({ kind: 'heading', el: el, rect: r, words: ws, hero: !!el.closest('.hero-text') });
        return;
      }
      var track = el.classList.contains('logos') && el.querySelector('.logos-track');
      if (track && getComputedStyle(track).display === 'flex') {     // esteira em movimento: a fileira inteira é um corpo
        add({ kind: 'block', el: el, rect: r, tight: false });
        return;
      }
      if (el.matches(ATOM) || (el.tagName !== 'BODY' && el.tagName !== 'MAIN' && leafish(el) && hasContent(el))) {
        if (r.width < 2 || r.height < 2) return;
        var v = visualRect(el, r);
        add({ kind: 'block', el: el, rect: v.rect, tight: v.tight });
        return;
      }
      [].forEach.call(el.children, walk);
    }
    walk(document.body);
    return atoms;
  }

  var weight = function (a) { return a.kind === 'heading' ? (a.merged ? 1 : a.words.length) : 1; };

  // agrupa, na ordem combinada, até caber no limite de corpos
  function fit(atoms, limit, chosen) {
    var H = innerHeight;
    var count = function () { return atoms.reduce(function (n, a) { return n + weight(a); }, 0); };
    function merge(container) {                                    // troca os átomos dentro de `container` por ele mesmo
      var inside = atoms.filter(function (a) { return container.contains(a.el) && a.el !== container; });
      if (inside.length < 2) return;
      var first = atoms.indexOf(inside[0]);
      atoms = atoms.filter(function (a) { return inside.indexOf(a) === -1; });
      inside.forEach(function (a) { chosen.delete(a.el); });
      chosen.add(container);
      var r = container.getBoundingClientRect();
      atoms.splice(first, 0, { kind: 'block', el: container, rect: r, tight: false, top: r.top });
    }
    var sections = [].slice.call(document.querySelectorAll('main section, main .page-hero, footer'));
    var stats = document.querySelector('.stats');
    if (count() > limit && stats) merge(stats);                                       // (c) os 3 stats
    var splits = [].slice.call(document.querySelectorAll('main .split'));              // (d0) cada bloco de conteúdo abaixo da dobra (seções longas não viram uma tira)
    splits.forEach(function (s) { if (count() > limit && s.getBoundingClientRect().top >= H) merge(s); });
    sections.forEach(function (s) { if (count() > limit && s.getBoundingClientRect().top >= H) merge(s); });   // (d) seções abaixo da dobra
    atoms.forEach(function (a) { if (count() > limit && a.kind === 'heading' && !a.hero) a.merged = true; });  // (e) palavras de um título
    sections.forEach(function (s) { if (count() > limit) merge(s); });                // último recurso: as de cima também
    if (count() > limit) {                                                            // sobrou: os menores ficam no lugar
      var bySize = atoms.slice().sort(function (a, b) { return b.rect.width * b.rect.height - a.rect.width * a.rect.height; });
      var n = 0, keep = [];
      bySize.forEach(function (a) { if (n + weight(a) <= limit) { keep.push(a); n += weight(a); } });
      atoms = atoms.filter(function (a) { return keep.indexOf(a) !== -1; });
    }
    return atoms;
  }

  function safeBottom() {
    var p = document.createElement('div');
    p.style.cssText = 'position:fixed;left:0;bottom:0;width:0;height:0;padding-bottom:env(safe-area-inset-bottom,0px);visibility:hidden';
    document.body.appendChild(p);
    var h = p.offsetHeight;
    p.remove();
    return h;
  }

  // separa, sem sobreposição, os corpos já no tamanho final (só os que nascem na tela)
  function relax(list, W, floorY) {
    for (var iter = 0; iter < 60; iter++) {
      var moved = false;
      for (var i = 0; i < list.length; i++) for (var j = i + 1; j < list.length; j++) {
        var a = list[i], b = list[j];
        var ox = (a.w + b.w) / 2 + 3 - Math.abs(a.x - b.x), oy = (a.h + b.h) / 2 + 3 - Math.abs(a.y - b.y);
        if (ox <= 0 || oy <= 0) continue;
        var wa = b.w * b.h, wb = a.w * a.h, tot = wa + wb, fa = wa / tot, fb = wb / tot;   // o menor se mexe mais
        if (ox < oy) { var sx = a.x < b.x ? -1 : 1; a.x += sx * ox * fa; b.x -= sx * ox * fb; }
        else { var sy = a.y < b.y ? -1 : 1; a.y += sy * oy * fa; b.y -= sy * oy * fb; }
        moved = true;
      }
      list.forEach(function (o) { o.x = clamp(o.x, o.w / 2 + 1, W - o.w / 2 - 1); o.y = Math.min(o.y, floorY - o.h / 2 - 2); });
      if (!moved) break;
    }
  }

  // ── início ─────────────────────────────────────────────────────────────────
  function start(opts) {
    if (S) return false;
    var root = document.documentElement;
    var scrollY0 = window.scrollY, scrollX0 = window.scrollX;
    var W = root.clientWidth, H = innerHeight;
    var pad = 72 + safeBottom(), floorY = H - pad;
    var chosen = new Set();
    var atoms = fit(collect(chosen), mobile() ? 30 : 80, chosen);
    if (!atoms.length) return false;

    // expande em corpos: palavra, bloco ou título inteiro
    var bodies = [];
    atoms.forEach(function (a) {
      if (a.kind === 'heading' && !a.merged) {
        a.words.forEach(function (w) { bodies.push({ kind: 'word', w: w, rect: w.rect, holder: a.el, orig: w.range, tight: false, home: function () { return w.range.getBoundingClientRect(); } }); });
      } else {
        var rr = a.rect, el = a.el, tg = a.tight;
        bodies.push({ kind: 'block', el: el, rect: rr, holder: el, orig: el, tight: tg, home: function () { return tg ? visualRect(el, el.getBoundingClientRect()).rect : el.getBoundingClientRect(); } });
      }
    });

    // exclusividade (checagem explícita): nenhum corpo é ancestral ou descendente de outro
    var holdersSet = new Set(), clean = [];
    bodies.forEach(function (b) {
      var bad = false;
      holdersSet.forEach(function (h) { if (h !== b.holder && (h.contains(b.holder) || b.holder.contains(h))) bad = true; });
      if (bad) { if (DEV) console.warn('[desmontar] descartado (ancestral/descendente):', label(b.holder)); return; }
      holdersSet.add(b.holder);
      clean.push(b);
    });
    bodies = clean;

    // tamanho: no máximo 45% da largura e 40% da altura; depois, um orçamento de área para a pilha caber à vista
    bodies.forEach(function (b) {
      b.s = Math.min(1, MAX_W * W / b.rect.width, MAX_H * H / b.rect.height);
    });
    var area = bodies.reduce(function (n, b) { return n + b.rect.width * b.rect.height * b.s * b.s; }, 0);
    var k = Math.min(1, Math.sqrt((mobile() ? FILL_M : FILL) * W * floorY / area));
    k = Math.max(k, 0.3);
    bodies.forEach(function (b) { b.s *= k; b.bw = b.rect.width * b.s; b.bh = b.rect.height * b.s; });

    // camadas: os maiores embaixo, os menores por cima
    bodies.slice().sort(function (a, b) { return b.bw * b.bh - a.bw * a.bh; }).forEach(function (b, i) { b.z = i + 1; });

    if (DEV) {
      var by = {};
      bodies.forEach(function (b) { var l = b.kind === 'word' ? 'palavra de ' + label(b.holder) : label(b.holder); by[l] = (by[l] || 0) + 1; });
      console.info('[desmontar] corpos criados: ' + bodies.length + ' | escala extra ' + k.toFixed(2) + ' | por seletor: ' + JSON.stringify(by));
    }

    var layer = document.createElement('div');
    layer.id = 'debris-layer';
    layer.setAttribute('aria-hidden', 'true');
    document.body.appendChild(layer);

    var engine = Engine.create({ enableSleeping: true, positionIterations: 10, velocityIterations: 8 });
    engine.gravity.y = 1.15;
    var holders = new Map(), rain = [], items = [];

    S = {
      layer: layer, engine: engine, items: items, rain: rain, holders: holders, frames: [], btn: null, W: W, H: H, topZ: bodies.length + 10,
      raf: 0, last: 0, acc: 0, drag: null, scrollY: scrollY0, scrollX: scrollX0, t0: performance.now(), leaving: false, handlers: []
    };

    // 1º: separa os visíveis já no tamanho final; 2º: cria as cópias (originais ainda visíveis); 3º: esconde os originais
    var vis = [];
    bodies.forEach(function (b) {
      var r = b.rect;
      var onScreen = r.bottom > 0 && r.top < H && r.right > 0 && r.left < W;
      holders.set(b.holder, (holders.get(b.holder) || 0) + 1);
      if (onScreen) vis.push({ b: b, x: r.left + r.width / 2, y: r.top + r.height / 2, w: b.bw, h: b.bh, x0: r.left + r.width / 2, y0: r.top + r.height / 2 });
      else rain.push(b);
    });
    relax(vis, W, floorY);
    vis.forEach(function (o) { spawn(o.b, o.x, o.y, true, { x: o.x0, y: o.y0 }); });
    holders.forEach(function (_, h) { h.classList.add('is-debris'); });
    // molduras (bordas) de contêineres que ficaram para trás somem junto
    [].forEach.call(document.querySelectorAll('main *, footer *'), function (n) {
      if (n.closest('.is-debris, .debris, .term, .term-dock')) return;
      var cs = getComputedStyle(n);
      if (parseFloat(cs.borderTopWidth) > 0 || parseFloat(cs.borderBottomWidth) > 0 || parseFloat(cs.borderLeftWidth) > 0) { n.classList.add('is-debris-frame'); S.frames.push(n); }
    });
    root.classList.add('is-wrecked');                               // trava a rolagem; o header perde o fundo
    rain.forEach(function (b, i) { b.spawnAt = i * RAIN_GAP; b.slot = (i * 0.61803398875) % 1; });   // chuva: ordem do documento, x distribuído

    var th = 600;
    var wallOpts = { isStatic: true, isSensor: false, collisionFilter: { group: 0, category: 1, mask: 0xFFFFFFFF } };
    Composite.add(engine.world, [
      Bodies.rectangle(W / 2, floorY + th / 2, W * 3, th, wallOpts),
      Bodies.rectangle(-th / 2 + 8, H / 2, th, H * 8, wallOpts),            // paredes 8px para dentro: os cantos arredondados não vazam
      Bodies.rectangle(W + th / 2 - 8, H / 2, th, H * 8, wallOpts)
    ]);

    var btn = document.createElement('button');
    btn.type = 'button'; btn.className = 'remount-btn'; btn.textContent = 'Remontar';
    document.body.appendChild(btn);
    S.btn = btn;

    function on(target, type, fn, o) { target.addEventListener(type, fn, o); S.handlers.push([target, type, fn, o]); }
    on(btn, 'click', function () { stop(); });
    on(layer, 'pointerdown', grab);
    on(window, 'pointermove', move);
    on(window, 'pointerup', release);
    on(window, 'pointercancel', release);
    on(window, 'resize', function () { if (Math.abs(innerWidth - W) > 40 && performance.now() - S.t0 > 400) stop(); });
    on(window, 'orientationchange', function () { stop(); });
    on(window, 'pagehide', function () { stop(true); });
    on(window, 'wheel', function (e) { e.preventDefault(); }, { passive: false });
    on(window, 'keydown', function (e) {
      if (/^(PageUp|PageDown|Home|End| )$/.test(e.key) && !/INPUT|TEXTAREA/.test(e.target.tagName)) e.preventDefault();
    });

    onEndCb = opts && opts.onEnd;
    S.t0 = performance.now();
    draw(S.t0, true);
    wake();
    return true;
  }

  // cria a cópia e o corpo (já no tamanho encolhido); `from` = centro original, para o encolher animado
  function spawn(b, x, y, onScreen, from) {
    var r = b.rect;
    var el = b.kind === 'word' ? cloneWord(b.w) : cloneBlock(b.el, r, b.tight);
    el.style.zIndex = String(b.z);
    S.layer.appendChild(el);
    var w = Math.max(6, b.bw - 2), h = Math.max(6, b.bh - 2);
    var area = w * h;
    var rad = clamp(Math.min(w, h) / 2 - 1, 0, b.kind === 'word' ? 3 : 14);
    var body = Bodies.rectangle(x, y, w, h, {
      chamfer: rad > 0 ? { radius: rad } : undefined, restitution: 0.2, friction: 0.5, frictionStatic: 0.9, frictionAir: 0.012,
      density: 0.0012 * clamp(Math.sqrt(9000 / area), 0.3, 2),      // massa ~ √área: o grande não esmaga o pequeno
      sleepThreshold: 45, slop: 0.05, isSensor: false, collisionFilter: { group: 0, category: 1, mask: 0xFFFFFFFF }
    });
    Body.setAngle(body, (Math.random() - 0.5) * (onScreen ? 0.14 : 0.3));
    Body.setAngularVelocity(body, (Math.random() - 0.5) * 0.05);
    Body.setVelocity(body, { x: (Math.random() - 0.5) * 2, y: onScreen ? 0 : 4 });
    Composite.add(S.engine.world, body);
    S.items.push({ el: el, body: body, w: r.width, h: r.height, s: b.s, z: b.z, b: b, from: from || null, t0: performance.now(), lx: null, ly: null, la: null, ls: null, holder: b.holder });
  }

  // posição de nascimento da chuva: x distribuído e sem sobrepor quem acabou de nascer
  function rainSpot(b) {
    var w = b.bw, h = b.bh, x = w / 2 + 2 + b.slot * Math.max(0, S.W - w - 4), y = -h / 2 - 30, again = true, guard = 0;
    while (again && guard++ < 60) {
      again = false;
      for (var i = 0; i < S.items.length; i++) {
        var o = S.items[i].body;
        var ow = o.bounds.max.x - o.bounds.min.x, oh = o.bounds.max.y - o.bounds.min.y;
        if (Math.abs(o.position.x - x) < (ow + w) / 2 + 4 && Math.abs(o.position.y - y) < (oh + h) / 2 + 4) { y = o.position.y - (oh + h) / 2 - 8; again = true; }
      }
    }
    return { x: x, y: y };
  }

  function awake(now) {
    if (S.drag || S.rain.length) return true;
    return S.items.some(function (it) { return !it.body.isSleeping || (it.from && now - it.t0 < SHRINK_MS + 40); });
  }
  function wake() {
    if (!S || S.raf || S.leaving) return;
    S.last = 0;
    S.raf = requestAnimationFrame(frame);
  }
  function frame(t) {
    if (!S) return;
    S.raf = 0;
    var dt = S.last ? Math.min(32, t - S.last) : 16.667;
    S.last = t;
    S.acc += dt;
    var elapsed = t - S.t0;
    while (S.rain.length && S.rain[0].spawnAt <= elapsed) {          // a cópia e o corpo só nascem na hora de cair
      var b = S.rain.shift(), p = rainSpot(b);
      spawn(b, p.x, p.y, false, null);
    }
    var steps = 0;
    while (S.acc >= 16.667 && steps < 3) { Engine.update(S.engine, 16.667); S.acc -= 16.667; steps++; }
    draw(t, false);
    if (awake(t)) S.raf = requestAnimationFrame(frame);              // tudo adormecido e sem arrasto: o loop para
  }
  function draw(t, force) {
    var now = performance.now();
    S.items.forEach(function (it) {
      var b = it.body, x = b.position.x, y = b.position.y, a = b.angle, sc = it.s;
      var shrinking = it.from && now - it.t0 < SHRINK_MS;
      if (shrinking) {                                               // encolhe e desliza do lugar original (scale + translate, ~250ms)
        var e = 1 - Math.pow(1 - (now - it.t0) / SHRINK_MS, 3);
        sc = 1 + (it.s - 1) * e;
        x = it.from.x + (x - it.from.x) * e;
        y = it.from.y + (y - it.from.y) * e;
      } else if (!force && b.isSleeping && it.lx !== null && !it.dirty) return;
      if (!force && !shrinking && it.lx !== null && Math.abs(x - it.lx) < 0.05 && Math.abs(y - it.ly) < 0.05 && Math.abs(a - it.la) < 0.0005 && sc === it.ls) return;
      it.lx = x; it.ly = y; it.la = a; it.ls = sc; it.dirty = false;
      it.el.style.transform = 'translate3d(' + (x - it.w / 2).toFixed(2) + 'px,' + (y - it.h / 2).toFixed(2) + 'px,0) rotate(' + a.toFixed(4) + 'rad) scale(' + sc.toFixed(4) + ')';
    });
  }

  // ── arrastar e arremessar: segue o dedo, sobe para o topo e voa com a velocidade do gesto ──
  function grab(e) {
    if (!S || S.leaving || S.drag || e.button > 0) return;
    var el = e.target.closest && e.target.closest('.debris');
    if (!el) return;
    var it = S.items.filter(function (i) { return i.el === el; })[0];
    if (!it) return;
    e.preventDefault();
    try { el.setPointerCapture(e.pointerId); } catch (err) {}
    var b = it.body, dx = e.clientX - b.position.x, dy = e.clientY - b.position.y, c = Math.cos(-b.angle), s = Math.sin(-b.angle);
    var con = Constraint.create({ pointA: { x: e.clientX, y: e.clientY }, bodyB: b, pointB: { x: dx * c - dy * s, y: dx * s + dy * c }, stiffness: 0.35, damping: 0.2, length: 0 });
    Composite.add(S.engine.world, con);
    Sleeping.set(b, false);
    el.classList.add('is-grabbed');
    el.style.zIndex = String(++S.topZ);                              // o arrastado vai para o topo
    S.drag = { it: it, con: con, id: e.pointerId, pts: [{ x: e.clientX, y: e.clientY, t: performance.now() }] };
    wake();
  }
  function move(e) {
    var d = S && S.drag;
    if (!d || e.pointerId !== d.id) return;
    d.con.pointA.x = clamp(e.clientX, 0, S.W);
    d.con.pointA.y = clamp(e.clientY, -S.H, S.H);
    var now = performance.now();
    d.pts.push({ x: e.clientX, y: e.clientY, t: now });
    while (d.pts.length > 2 && now - d.pts[0].t > 100) d.pts.shift();
    Sleeping.set(d.it.body, false);
    wake();
  }
  function release(e) {
    var d = S && S.drag;
    if (!d || e.pointerId !== d.id) return;
    Composite.remove(S.engine.world, d.con);
    d.it.el.classList.remove('is-grabbed');
    var a = d.pts[0], b = d.pts[d.pts.length - 1], dt = Math.max(16, b.t - a.t), k = 16.667 / dt;   // px/ms → px por passo
    Body.setVelocity(d.it.body, { x: clamp((b.x - a.x) * k, -38, 38), y: clamp((b.y - a.y) * k, -38, 38) });
    Sleeping.set(d.it.body, false);
    S.drag = null;
    wake();
  }

  // ── montar: voam de volta ao lugar exato (~700ms no total, em cascata) ─────
  function stop(instant) {
    if (!S || S.leaving) return;
    var st = S, root = document.documentElement;
    st.leaving = true;
    if (st.raf) cancelAnimationFrame(st.raf);
    st.raf = 0;
    if (st.drag) { Composite.remove(st.engine.world, st.drag.con); st.drag = null; }
    st.handlers.forEach(function (h) { h[0].removeEventListener(h[1], h[2], h[3]); });
    st.btn.remove();
    st.rain.length = 0;                                              // o que ainda não caiu nem chega a aparecer

    var done = 0, n = st.items.length;
    var finish = function () {
      st.holders.forEach(function (_, h) { h.classList.remove('is-debris'); });
      st.frames.forEach(function (f) { f.classList.remove('is-debris-frame'); });
      root.classList.remove('is-wrecked');
      st.layer.remove();
      window.scrollTo({ left: st.scrollX, top: st.scrollY, behavior: 'instant' });   // mesma posição de antes
      Composite.clear(st.engine.world, false);
      Engine.clear(st.engine);
      if (S === st) S = null;
      var cb = onEndCb;
      onEndCb = null;
      if (cb) cb();
    };
    if (instant || !n) { finish(); return; }

    var order = st.items.slice().sort(function (a, b) { return a.body.position.y - b.body.position.y; });
    var stagger = n > 1 ? 180 / (n - 1) : 0;                         // cascata de 180ms + 520ms de voo ≈ 700ms
    order.forEach(function (it, i) {
      it.el.style.pointerEvents = 'none';
      var r = it.b.home();                                           // original invisível, layout intacto (rolagem ainda travada)
      var from = it.el.style.transform || 'translate3d(0,0,0)';
      var to = 'translate3d(' + r.left.toFixed(2) + 'px,' + r.top.toFixed(2) + 'px,0) rotate(0rad) scale(1)';
      var anim = it.el.animate([{ transform: from }, { transform: to }], { duration: 520, delay: i * stagger, easing: EASE, fill: 'forwards' });
      anim.onfinish = function () {
        it.el.remove();
        if (++done === n) finish();
      };
    });
  }

  window.PortfolioPhysics = {
    start: start,
    stop: function () { stop(false); },
    active: function () { return !!S; },
    _state: function () { return S; }
  };
})();
