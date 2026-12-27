(() => {
  const root = document.documentElement;
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const $ = (s, c = document) => c.querySelector(s);
  const $$ = (s, c = document) => Array.from(c.querySelectorAll(s));

  /* ---------- language link follows the current section or open case ---------- */
  const langLink = $('[data-lang-link]');
  const syncLang = () => {
    if (!langLink) return;
    const hash = /^#(?:case\/[\w-]+|top|work|about|interests|contacts)$/.test(location.hash) ? location.hash : '';
    langLink.href = langLink.dataset.langTarget + hash;
  };
  syncLang();
  window.addEventListener('hashchange', syncLang);

  /* ---------- safety net: plain photo if the particle portrait doesn't start ---------- */
  (() => {
    const f = $('#frame'), im = f && $('img', f);
    if (!im) return;
    const check = () => setTimeout(() => { if (!f.classList.contains('gl')) f.classList.add('nogl'); }, 1500);
    if (im.complete && im.naturalWidth) check(); else im.addEventListener('load', check, { once: true });
  })();

  /* ---------- split the statement into words ---------- */
  $$('[data-words]').forEach(el => {
    let i = 0;
    const walk = node => {
      Array.from(node.childNodes).forEach(c => {
        if (c.nodeType === 3) {
          const frag = document.createDocumentFragment();
          c.textContent.split(/([\s ]+)/).forEach(part => {
            if (!part) return;
            if (/^[\s ]+$/.test(part)) { frag.appendChild(document.createTextNode(part)); return; }
            const s = document.createElement('span');
            s.className = 'w'; s.style.setProperty('--i', i++); s.textContent = part;
            frag.appendChild(s);
          });
          c.replaceWith(frag);
        } else if (c.nodeType === 1) walk(c);
      });
    };
    walk(el);
    el.classList.add('split');
  });

  /* ---------- start the load sequence once fonts are in ---------- */
  let started = false;
  const start = () => {
    if (started) return; started = true;
    requestAnimationFrame(() => requestAnimationFrame(() => {
      root.classList.add('is-in');
      window.dispatchEvent(new Event('yb:in'));
    }));
  };
  const fontsReady = (window.__fontCss || Promise.resolve()).then(() => document.fonts
    ? Promise.all(['400 1em Geist', '400 1em "Geist Mono"'].map(f => document.fonts.load(f))) : null).catch(() => {});
  Promise.race([fontsReady, new Promise(r => setTimeout(r, 1500))]).then(start);
  setTimeout(start, 2500);

  /* ---------- header lens: content passing under the header bends as if through glass ---------- */
  (() => {
    const fog = $('.fog'), flt = $('#lens'), fx = $('#lens-x'), fy = $('#lens-y'), fk = $('#lens-k'), fdy = $('#lens-dy');
    const ua = navigator.userAgent;
    // SVG filters inside backdrop-filter only render in Chromium; other browsers keep the soft blur
    const chromium = /Chrome\/|Edg\//.test(ua) && !/Firefox|FxiOS|CriOS|EdgiOS/.test(ua);
    if (!fog || !flt || !fx || !fy || !fk || !fdy || !chromium || reduce) return;
    const S = 120;          // feDisplacementMap scale
    const PULL = .4;        // vertical: the top row shows content from 40% of the lens height below
    const SPREAD = .04;     // sideways: at the top corners content moves out by 2% of the width
    const ramp = (w, h, f) => {
      const c = document.createElement('canvas'); c.width = w; c.height = h;
      const g = c.getContext('2d'), im = g.createImageData(w, h);
      for (let i = 0; i < w * h; i++) { const v = Math.round(255 * f(i)); im.data[i * 4] = im.data[i * 4 + 1] = im.data[i * 4 + 2] = v; im.data[i * 4 + 3] = 255; }
      g.putImageData(im, 0, 0);
      return c.toDataURL('image/png');
    };
    const href = (el, url) => { el.setAttribute('href', url); el.setAttributeNS('http://www.w3.org/1999/xlink', 'xlink:href', url); };
    const build = (w, h) => {
      const W = Math.max(2, Math.round(w)), L = Math.max(2, Math.round(h));
      const cw = Math.max(2, Math.round(W / 4));
      href(fx, ramp(cw, 1, i => 1 - (i + .5) / cw));                       // 1 at the left edge, 0 at the right
      href(fy, ramp(1, L, i => { const u = 1 - (i + .5) / L; return u * u; }));
      for (const el of [flt, fx, fy]) { el.setAttribute('width', W); el.setAttribute('height', L); }
      const K = W * SPREAD / S;
      fk.setAttribute('slope', K); fk.setAttribute('intercept', .5 - K / 2);
      fdy.setAttribute('slope', L * PULL / S);
    };
    fog.classList.add('lens');
    if ('ResizeObserver' in window) {
      let tm = 0, first = true;
      new ResizeObserver(([e]) => {
        const b = e.borderBoxSize && e.borderBoxSize[0];
        const w = b ? b.inlineSize : e.contentRect.width, h = b ? b.blockSize : e.contentRect.height;
        clearTimeout(tm);
        if (first) { first = false; build(w, h); } else tm = setTimeout(() => build(w, h), 150);
      }).observe(fog);
    } else { const r = fog.getBoundingClientRect(); build(r.width, r.height); }
  })();

  /* ---------- theme switch: dark by default, light on request; the choice is remembered ---------- */
  (() => {
    const btn = $('.theme-tg');
    if (!btn) return;
    const meta = $('meta[name="theme-color"]');
    const sync = () => {
      const light = root.getAttribute('data-theme') === 'light';
      btn.setAttribute('aria-pressed', light ? 'true' : 'false');
      if (meta) meta.setAttribute('content', light ? '#FFFFFF' : '#0A0A0B');
    };
    // a theme picked with the switch is remembered; until then the page follows the system theme, live
    const apply = (theme, remember = true) => {
      root.setAttribute('data-theme', theme);
      if (remember) { try { localStorage.setItem('theme', theme); } catch (e) {} }
      sync();
    };
    const sys = matchMedia('(prefers-color-scheme: dark)');
    const picked = () => { try { return /^(light|dark)$/.test(localStorage.getItem('theme') || ''); } catch (e) { return false; } };
    const follow = () => { if (!picked()) apply(sys.matches ? 'dark' : 'light', false); };
    if (sys.addEventListener) sys.addEventListener('change', follow); else if (sys.addListener) sys.addListener(follow);
    const warm = () => {
      window.dispatchEvent(new Event('yb:warm'));
      $$('.proj-media img').forEach(el => {
        if (el.dataset.warm || getComputedStyle(el).display !== 'none') return;
        el.dataset.warm = '1';
        const im = new Image();
        if (el.getAttribute('sizes')) im.sizes = el.getAttribute('sizes');
        if (el.getAttribute('srcset')) im.srcset = el.getAttribute('srcset');
        im.src = el.getAttribute('src');
      });
    };
    ['pointerenter', 'focus', 'touchstart'].forEach(ev => btn.addEventListener(ev, warm, { passive: true }));
    btn.addEventListener('click', () => {
      warm();
      const next = root.getAttribute('data-theme') === 'light' ? 'dark' : 'light';
      if (!document.startViewTransition || reduce) { apply(next); return; }
      const r = btn.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height / 2;
      root.style.setProperty('--tx', x + 'px');
      root.style.setProperty('--ty', y + 'px');
      root.style.setProperty('--tr', Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y)) + 'px');
      root.classList.add('theming');                       // no colour transitions: the new look is final at once
      const vt = document.startViewTransition(() => apply(next));
      vt.ready.then(() => root.classList.add('vt-run'), () => {});   // canvases hold their frame while the circle opens
      vt.finished.finally(() => root.classList.remove('theming', 'vt-run'));
    });
    sync();
  })();

  /* ---------- reveal sections below the first screen ---------- */
  const rv = $$('[data-rv]');
  if ('IntersectionObserver' in window && !reduce) {
    root.classList.add('rv-on');
    const io = new IntersectionObserver(es => es.forEach(e => {
      if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); }
    }), { rootMargin: '0px 0px -16% 0px', threshold: 0 });
    rv.forEach(el => io.observe(el));
  }

  /* ---------- the cursor: on desktop a soft mote ringed with fine dust, like the motes on the first screen,
     follows the mouse over the whole page and says what is under it: forward into a case, up and out for
     another site, dots where there is text to read, a copy mark on the email.
     Elsewhere it settles into a small mote with a dot. The dust lags a moving cursor, so it trails like a cloud. ---------- */
  (() => {
    const pc = $('.pcur');
    const mq = matchMedia('(min-width:1024px) and (hover:hover) and (pointer:fine)');
    if (!pc) return;
    const cv = $('canvas', pc), g = cv && cv.getContext('2d');
    if (!g) return;
    const glyphs = {};
    $$('.pg', pc).forEach(el => { glyphs[el.dataset.g] = el; });

    // what each part of the page asks for; the nearest tagged ancestor of the element under the mouse wins
    const tag = (sel, v) => $$(sel).forEach(el => { if (!el.dataset.cur) el.dataset.cur = v; });
    tag('#copy-email', 'copy');
    tag('a[target="_blank"]', 'ext');
    tag('.proj', 'right');
    tag('.about', 'read');
    tag('[data-case-next]', 'right');
    tag('a[href^="#"], button', 'link');
    // disc radius, dust spread and dust strength per state
    const ST = {
      none: { R: 14, sp: .6, da: .55, g: 'dot' },
      link: { R: 21, sp: .78, da: .75, g: 'dot' },
      right: { R: 32, sp: 1, da: 1, g: 'right' },
      ext: { R: 32, sp: 1, da: 1, g: 'ext' },
      copy: { R: 32, sp: 1, da: 1, g: 'copy' },
      read: { R: 32, sp: 1, da: 1, g: 'read' }
    };

    const HALF = 200;                       // the canvas is 400px square, centred on the pointer
    const rgba = (c, a) => 'rgba(' + c[0] + ',' + c[1] + ',' + c[2] + ',' + a + ')';
    const lift = (c, k) => c.map(v => Math.round(v + (255 - v) * k));
    const mk = (stops, n = 64) => {
      const c = document.createElement('canvas'); c.width = c.height = n;
      const x = c.getContext('2d'), gr = x.createRadialGradient(n / 2, n / 2, 0, n / 2, n / 2, n / 2);
      stops.forEach(([o, col, a]) => gr.addColorStop(o, rgba(col, a)));
      x.fillStyle = gr; x.fillRect(0, 0, n, n);
      return c;
    };
    // the hero palette, white through ice blue to mint. The cursor is inverted by a difference blend: on the dark
    // page it looks as drawn, on the light page and over white type or a filled button it turns dark.
    const TINTS_DARK = [[236, 244, 255], [196, 224, 255], [166, 210, 252], [166, 240, 222], [196, 250, 214]];
    const TINTS_BLEND = [[255, 255, 255], [238, 246, 255], [228, 240, 255], [228, 252, 246], [236, 252, 240]];
    let dpr = 1, spr = null;
    const setup = () => {
      const dark = /dark/.test(getComputedStyle(root).colorScheme || '');
      pc.classList.toggle('dark', dark);
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      cv.width = cv.height = Math.round(HALF * 2 * dpr);
      const T = dark ? TINTS_DARK : TINTS_BLEND, c0 = T[0], c1 = T[1];
      spr = {
        // barely there: a faint body and a thin, soft rim; the glyph and the dust carry the shape
        disc: mk([[0, c1, .035], [.6, c1, .04], [.8, lift(c0, .3), .11], [.9, c0, .06], [1, c1, 0]], 256),
        halo: mk([[0, c1, .025], [.45, c1, .01], [1, c1, 0]], 128),
        dots: T.map(c => mk([[0, lift(c, .55), 1], [.11, lift(c, .3), 1], [.2, c, .55], [.42, c, .14], [.7, c, .03], [1, c, 0]])),
        boke: T.map(c => mk([[0, c, .3], [.62, c, .3], [.86, lift(c, .4), .38], [1, c, 0]]))
      };
    };
    // the dust: mostly fine sharp motes, a few small soft discs, each on its own slow orbit and with its own lag
    let sd = 7;
    const rnd = () => (sd = (sd * 16807) % 2147483647) / 2147483647;
    const D = Array.from({ length: 44 }, () => {
      const big = rnd() < .2;
      return {
        a: rnd() * 6.283, r: 40 + Math.pow(rnd(), 1.5) * 92, w: (rnd() < .5 ? -1 : 1) * (.1 + rnd() * .38),
        k: .05 + rnd() * .12, ph: rnd() * 6.283, tw: .8 + rnd() * 1.6, big,
        sz: big ? 2.2 + rnd() * 2.2 : .7 + rnd() * .9, tn: Math.floor(rnd() * 5) % 5, x: 0, y: 0
      };
    });
    let cx = -400, cy = -400, tx = -400, ty = -400, s = 0, ts = 0, raf = 0, last = 0, mx = -1, my = -1, moved = 0;
    let state = 'none';
    const cur = { R: ST.none.R, sp: ST.none.sp, da: ST.none.da };
    const tick = now => {
      raf = 0;
      const dt = Math.min(.05, last ? (now - last) / 1000 : 1 / 60); last = now;
      const t = reduce ? 0 : now / 1000;
      const f = r => reduce ? 1 : 1 - Math.pow(1 - r, dt * 60);   // frame-rate independent easing
      const st = ST[state];
      cx += (tx - cx) * f(.24); cy += (ty - cy) * f(.24);
      s += (ts - s) * f(ts ? .12 : .09);
      if (Math.abs(ts - s) < .003) s = ts;
      cur.R += (st.R - cur.R) * f(.14); cur.sp += (st.sp - cur.sp) * f(.1); cur.da += (st.da - cur.da) * f(.1);
      pc.style.transform = `translate3d(${cx.toFixed(1)}px,${cy.toFixed(1)}px,0)`;
      g.setTransform(dpr, 0, 0, dpr, 0, 0);
      g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1;
      g.clearRect(0, 0, HALF * 2, HALF * 2);
      g.globalCompositeOperation = 'lighter';
      // dust: out from the centre on the way in, wider and fading on the way out
      const spread = (ts ? .3 + .7 * s : 1.75 - .75 * s) * cur.sp;
      for (const p of D) {
        const a = p.a + t * p.w;
        const gx = cx + Math.cos(a) * p.r * spread + Math.sin(t * .7 + p.ph) * 6;
        const gy = cy + Math.sin(a) * p.r * spread * .9 + Math.cos(t * .6 + p.ph) * 6;
        p.x += (gx - p.x) * f(p.k); p.y += (gy - p.y) * f(p.k);
        let lx = p.x - cx, ly = p.y - cy;
        const d = Math.hypot(lx, ly), lim = HALF - 12;
        if (d > lim) { lx *= lim / d; ly *= lim / d; }
        lx += HALF; ly += HALF;
        const tw = .65 + .35 * Math.sin(t * p.tw + p.ph * 3);
        if (p.big) {
          const R = p.sz * 2.2;
          g.globalAlpha = .34 * s * tw * cur.da;
          g.drawImage(spr.boke[p.tn], lx - R, ly - R, 2 * R, 2 * R);
        } else {
          const r = p.sz * 4;
          g.globalAlpha = .8 * s * tw * cur.da;
          g.drawImage(spr.dots[p.tn], lx - r, ly - r, 2 * r, 2 * r);
        }
      }
      // the large mote itself, breathing a little
      const R = cur.R * (.35 + .65 * s) * (1 + .025 * Math.sin(t * 1.4));
      g.globalAlpha = s;
      g.drawImage(spr.halo, HALF - R * 1.9, HALF - R * 1.9, R * 3.8, R * 3.8);
      g.drawImage(spr.disc, HALF - R, HALF - R, 2 * R, 2 * R);
      // keep drifting while the mouse is around; rest after a few still seconds, or once faded out
      const settling = s !== ts || Math.abs(tx - cx) > .3 || Math.abs(ty - cy) > .3 || Math.abs(st.R - cur.R) > .1;
      if (settling || (ts && now - moved < 6000)) raf = requestAnimationFrame(tick);
      else last = 0;
    };
    const kick = () => { if (!raf) raf = requestAnimationFrame(tick); };
    const glyph = () => {
      const want = ts ? ST[state].g : '';
      for (const k in glyphs) glyphs[k].classList.toggle('on', k === want);
    };
    const setState = v => {
      v = ST[v] ? v : 'none';
      if (v === state) return;
      state = v; glyph(); kick();
    };
    const stateAt = el => { const c = el && el.closest && el.closest('[data-cur]'); return c ? c.dataset.cur : 'none'; };
    const show = on => {
      if (on && !mq.matches) on = false;
      if (on && s < .05) {                       // start right under the pointer, dust gathered in the middle
        cx = tx; cy = ty;
        D.forEach(p => { p.x = cx; p.y = cy; });
      }
      ts = on ? 1 : 0;
      glyph(); kick();
    };
    const enable = () => root.classList.toggle('cur-on', mq.matches);
    setup(); enable();
    const mqDark = matchMedia('(prefers-color-scheme: dark)');
    if (mqDark.addEventListener) mqDark.addEventListener('change', () => { setup(); kick(); });
    new MutationObserver(() => { setup(); kick(); }).observe(root, { attributes: true, attributeFilter: ['data-theme'] });
    window.addEventListener('pointermove', e => {
      if (e.pointerType !== 'mouse' || !mq.matches) return;
      mx = tx = e.clientX; my = ty = e.clientY; moved = performance.now();
      setState(stateAt(e.target));
      if (!ts) show(true); else kick();
    }, { passive: true });
    // out of the window: fade away, come back where the mouse re-enters
    document.addEventListener('mouseout', e => { if (!e.relatedTarget) show(false); });
    // the page can scroll under a still mouse: check what is under it now
    let sc = 0;
    const recheck = () => {
      if (mx < 0 || sc || !ts) return;
      sc = requestAnimationFrame(() => { sc = 0; moved = performance.now(); setState(stateAt(document.elementFromPoint(mx, my))); kick(); });
    };
    document.addEventListener('scroll', recheck, { passive: true, capture: true });
    // a layer wiping in or out changes what is under the mouse: look again as it starts and once it has settled
    window.addEventListener('yb:layer', () => { setTimeout(recheck, 60); setTimeout(recheck, 950); });
    if (mq.addEventListener) mq.addEventListener('change', () => { enable(); if (!mq.matches) show(false); });
  })();

  /* ---------- case studies: each opens over the page from its project, has its own address (#case/<slug>),
     closes with Back, Esc or the browser's back button and returns to where the reader was ---------- */
  (() => {
    const cases = {};
    $$('.case[data-case]').forEach(c => { cases[c.dataset.case] = c; });
    if (!Object.keys(cases).length) return;
    const hashOf = slug => '#case/' + slug;
    const slugOf = h => { const m = /^#case\/([\w-]+)$/.exec(h || ''); return m && cases[m[1]] ? m[1] : null; };
    let cur = null, lastY = 0, opener = null, pushed = false;
    const timers = new Map();
    // the page keeps its own scroll position across a case's history entry
    try { if ('scrollRestoration' in history) history.scrollRestoration = 'manual'; } catch (e) {}
    const open = (slug, from, push) => {
      const cs = cases[slug];
      if (!cs || cur === slug) return;
      if (cur) close(true);
      opener = from || null; lastY = window.scrollY; cur = slug;
      clearTimeout(timers.get(cs));
      const prog = $('.cs-prog', cs);
      cs.hidden = false; cs.scrollTop = 0; if (prog) prog.style.transform = 'scaleX(0)';
      root.classList.add('case-open');
      requestAnimationFrame(() => requestAnimationFrame(() => cs.classList.add('open')));
      if (push) { try { history.pushState({ case: slug }, '', hashOf(slug)); pushed = true; } catch (e) { pushed = false; } }
      syncLang();
      window.dispatchEvent(new Event('yb:layer'));
      setTimeout(() => cs.focus({ preventScroll: true }), 450);
    };
    const close = fromPop => {
      if (!cur) return;
      const cs = cases[cur]; cur = null;
      cs.classList.remove('open');
      root.classList.remove('case-open');
      window.scrollTo(0, lastY);
      requestAnimationFrame(() => window.scrollTo(0, lastY));
      timers.set(cs, setTimeout(() => { cs.hidden = true; if (!cur) window.scrollTo(0, lastY); }, 950));
      if (!fromPop) {
        if (pushed) { pushed = false; try { history.back(); } catch (e) {} }
        else if (slugOf(location.hash)) { try { history.replaceState(null, '', location.pathname + location.search); } catch (e) {} }
      } else pushed = false;
      syncLang();
      window.dispatchEvent(new Event('yb:layer'));
      if (opener && opener.focus && opener.offsetParent && getComputedStyle(opener).clipPath === 'none') opener.focus({ preventScroll: true });
    };
    // the whole card opens its case on a desktop; the "Case study" button does on a tablet or a phone
    $$('.proj[data-case]').forEach(p => {
      const slug = p.dataset.case;
      if (!cases[slug]) return;
      p.addEventListener('click', e => { if (e.target.closest('a')) return; open(slug, $('.proj-cta .btn', p), true); });
    });
    Object.values(cases).forEach(cs => {
      $$('[data-case-close]', cs).forEach(b => b.addEventListener('click', () => close(false)));
      const prog = $('.cs-prog', cs);
      cs.addEventListener('scroll', () => {
        if (!prog) return;
        const max = cs.scrollHeight - cs.clientHeight;
        prog.style.transform = `scaleX(${max > 0 ? Math.min(1, cs.scrollTop / max).toFixed(4) : 0})`;
      }, { passive: true });
    });
    // next case: the new one wipes up over the current one; the address follows, the way back still leads to Work
    const go = slug => {
      const from = cur && cases[cur], to = cases[slug];
      if (!from || !to || cur === slug) return;
      clearTimeout(timers.get(to));
      const prog = $('.cs-prog', to);
      to.hidden = false; to.scrollTop = 0; if (prog) prog.style.transform = 'scaleX(0)';
      cur = slug;
      requestAnimationFrame(() => requestAnimationFrame(() => { to.classList.add('open'); from.classList.remove('open'); }));
      timers.set(from, setTimeout(() => { from.hidden = true; }, 950));
      try { history.replaceState({ case: slug }, '', hashOf(slug)); } catch (e) {}
      syncLang();
      window.dispatchEvent(new Event('yb:layer'));
      setTimeout(() => to.focus({ preventScroll: true }), 450);
    };
    $$('[data-case-next]').forEach(b => b.addEventListener('click', () => go(b.dataset.caseNext)));
    document.addEventListener('keydown', e => { if (e.key === 'Escape' && cur) close(false); });
    window.addEventListener('popstate', () => { const s = slugOf(location.hash); if (s) open(s, null, false); else close(true); syncLang(); });
    const first = slugOf(location.hash);
    if (first) open(first, null, false);
  })();

  /* ---------- contacts: the email row copies the address; on phones and tablets it opens the mail app ---------- */
  const mailBtn = $('#copy-email');
  if (mailBtn) {
    const handle = $('.c-handle', mailBtn), status = $('#copy-status'), addr = mailBtn.dataset.email;
    const touch = matchMedia('(hover: none) and (pointer: coarse)');
    const icon = $('.c-a i', mailBtn), COPY = icon.innerHTML, ARROW = ($('.c-row:not(.is-copy) .c-a i') || icon).innerHTML;
    const labels = {
      write: mailBtn.dataset.labelWrite || ('Email ' + addr + ', write an email'),
      copy: mailBtn.dataset.labelCopy || ('Email ' + addr + ', copy to clipboard'),
      copied: mailBtn.dataset.copied || 'Copied to clipboard',
      hint: mailBtn.dataset.copyHint || 'Press Ctrl+C or ⌘C to copy',
    };
    const mode = () => {                // a finger: the row writes an email and looks like the other links
      const m = touch.matches;
      mailBtn.classList.toggle('is-copy', !m);
      icon.innerHTML = m ? ARROW : COPY;
      mailBtn.setAttribute('aria-label', m ? labels.write : labels.copy);
    };
    mode();
    if (touch.addEventListener) touch.addEventListener('change', mode); else if (touch.addListener) touch.addListener(mode);
    let tm = 0;
    const flash = msg => {
      clearTimeout(tm);
      handle.textContent = msg; status.textContent = msg;
      tm = setTimeout(() => { handle.textContent = addr; }, 1600);
    };
    const selectIt = () => { const r = document.createRange(); handle.textContent = addr; r.selectNodeContents(handle); const s = getSelection(); s.removeAllRanges(); s.addRange(r); };
    mailBtn.addEventListener('click', () => {
      if (touch.matches) { location.href = 'mailto:' + addr; return; }
      if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(addr).then(() => flash(labels.copied), () => { selectIt(); status.textContent = labels.hint; });
      else { selectIt(); status.textContent = labels.hint; }
    });
  }

  /* ---------- nav: letters scramble, then settle ---------- */
  const CH = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789#/_';
  $$('[data-scramble]').forEach(a => {
    const orig = a.textContent;
    let raf = 0;
    const run = () => {
      if (reduce) return;
      cancelAnimationFrame(raf);
      const t0 = performance.now();
      const step = now => {
        const p = (now - t0) / 420;
        const fixed = Math.floor(p * orig.length);
        let out = '';
        for (let i = 0; i < orig.length; i++) {
          const ch = orig[i];
          // letters and digits flicker; symbols like @ . / stay put, and lowercase stays lowercase
          if (i < fixed || !/[A-Za-z0-9]/.test(ch)) { out += ch; continue; }
          const r = CH[(Math.random() * 36) | 0];
          out += ch === ch.toLowerCase() && ch !== ch.toUpperCase() ? r.toLowerCase() : r;
        }
        a.textContent = p >= 1 ? orig : out;
        if (p < 1) raf = requestAnimationFrame(step);
      };
      raf = requestAnimationFrame(step);
    };
    const host = a.closest('a,button') || a;
    host.addEventListener('mouseenter', run);
    host.addEventListener('focus', run);
  });

  /* ---------- about: the statement lights up word by word as it scrolls past ---------- */
  $$('[data-scrub]').forEach(el => {
    const words = [];
    el.innerHTML = el.textContent.split(/(\s+)/).map(p => /^\s+$/.test(p) ? p : '<span class="sw">' + p + '</span>').join('');
    words.push(...el.querySelectorAll('.sw'));
    if (reduce) { words.forEach(w => w.classList.add('on')); return; }
    let lit = -1, near = true;
    const update = force => {
      if (!near && !force) return;
      const r = el.getBoundingClientRect(), vh = innerHeight;
      const p = Math.min(1, Math.max(0, (vh * .82 - r.top) / (r.height + vh * .32)));
      const n = Math.round(p * words.length);
      if (n === lit) return;
      lit = n;
      words.forEach((w, i) => w.classList.toggle('on', i < n));
    };
    window.addEventListener('scroll', () => update(), { passive: true });
    window.addEventListener('resize', () => update());
    // only words within a screen of the viewport are tracked; the observer also gives the first position without a forced layout
    if ('IntersectionObserver' in window) {
      new IntersectionObserver(([e]) => {
        if (e.isIntersecting) { near = true; el.classList.remove('far'); update(); }
        else { update(true); near = false; el.classList.toggle('far', e.boundingClientRect.top > 0); }
      }, { rootMargin: '100% 0px' }).observe(el);
    } else update();
  });

  /* ---------- background: a field of faint motes at several depths ---------- */
  (() => {
    const hero = $('.hero');
    const back = $('.bokeh-back'), front = $('.bokeh-front');
    const cb = back.getContext('2d'), cf = front.getContext('2d');
    if (!cb || !cf) return;
    const FOCUS = .46;   // depth that is in focus (0 far, 1 near)
    const SPLIT = .6;    // motes nearer than this are drawn in front of the portrait
    let W = 0, H = 0, dpr = 1, P = [], spr = null, dark = 1, raf = 0, visible = true, last = performance.now();
    let SX, SY, LN, CR, BL, DB;
    const ptr = { cx: -1e4, cy: -1e4, on: false, k: 0 };
    const par = { x: .5, y: .5, tx: .5, ty: .5 };
    const rgba = (c, a) => 'rgba(' + c[0] + ',' + c[1] + ',' + c[2] + ',' + a + ')';
    const mk = stops => {
      const c = document.createElement('canvas'); c.width = c.height = 64;
      const g = c.getContext('2d'), gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
      stops.forEach(([o, col, a]) => gr.addColorStop(o, rgba(col, a)));
      g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
      return c;
    };
    // palette: white through ice blue to mint; each mote takes one tint
    const TINTS_DARK = [[236, 244, 255], [196, 224, 255], [166, 210, 252], [166, 240, 222], [196, 250, 214]];
    // light light is invisible on a light page, so there the same hues turn deep and inky
    const TINTS_LIGHT = [[52, 60, 76], [38, 72, 118], [30, 86, 130], [24, 100, 92], [38, 104, 74]];
    const lift = (c, k) => c.map(v => Math.round(v + (255 - v) * k));
    const sprites = () => {
      dark = /dark/.test(getComputedStyle(root).colorScheme || '') ? 1 : 0;
      spr = (dark ? TINTS_DARK : TINTS_LIGHT).map(c => dark ? {
        dot: mk([[0, lift(c, .55), 1], [.11, lift(c, .3), 1], [.2, c, .55], [.42, c, .14], [.7, c, .03], [1, c, 0]]),
        bokeh: mk([[0, c, .3], [.62, c, .3], [.86, lift(c, .4), .38], [1, c, 0]])
      } : {
        dot: mk([[0, c, 1], [.3, c, .95], [.42, c, .4], [.56, c, .06], [1, c, 0]]),
        bokeh: mk([[0, c, .2], [.72, c, .26], [.88, c, .34], [1, c, 0]])
      });
    };
    const seed = () => {
      const n = Math.round(Math.min(1000, Math.max(260, W * H / 1500)));
      let s = 911;
      const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
      // most motes sit near the focus plane and stay sharp; the rest spread out into bokeh
      P = Array.from({ length: n }, () => ({
        x: r() * W, y: r() * H, z: r() < .6 ? FOCUS + (r() - .5) * .2 : r(),
        a0: r() * 6.283, w: (r() - .5) * .16, ph: r() * 6.283, sp: .5 + r() * .9, sz: .6 + r() * .8, tw: .8 + r() * 1.8, ox: 0, oy: 0, tn: Math.min(4, Math.floor(r() * 5))
      }));
      SX = new Float32Array(n); SY = new Float32Array(n); LN = new Float32Array(n);
      CR = new Float32Array(n); BL = new Float32Array(n); DB = new Float32Array(n);
    };
    const resize = () => {
      const rc = hero.getBoundingClientRect();
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = Math.round(rc.width), h = Math.round(rc.height);
      if (w === W && h === H) return;
      W = w; H = h;
      [back, front].forEach(c => { c.width = Math.max(1, Math.round(W * dpr)); c.height = Math.max(1, Math.round(H * dpr)); });
      seed();
    };
    const ss = (a, b, x) => { const k = Math.min(1, Math.max(0, (x - a) / (b - a))); return k * k * (3 - 2 * k); };
    const draw = now => {
      raf = 0;
      if (!W || !H) return;
      if (root.classList.contains('vt-run')) { raf = requestAnimationFrame(draw); return; }   // theme reveal running
      const dt = Math.min(.05, (now - last) / 1000); last = now;
      const t = reduce ? 0 : now / 1000;
      const rc = hero.getBoundingClientRect();
      ptr.k += ((ptr.on ? 1 : 0) - ptr.k) * .08;
      par.x += (par.tx - par.x) * .04; par.y += (par.ty - par.y) * .04;
      const px = ptr.cx - rc.left, py = ptr.cy - rc.top;
      const K = Math.min(W, H);
      const core0 = Math.max(.7, K * .0014);   // in-focus core, about 1.3px
      const bmax = K * .0065, dof = K * .018;  // bokeh discs stay small, under ~6px
      const Rp = Math.max(180, K * .32);            // reach of the cursor or finger
      const sy = window.scrollY, n = P.length;

      for (let i = 0; i < n; i++) {
        const p = P[i];
        if (!reduce) {
          // each mote wanders: its heading turns slowly and sways, so the drift has no single direction
          const a = p.a0 + t * p.w + Math.sin(t * .2 * p.sp + p.ph) * .9;
          const v = (4 + 10 * p.z) * p.sp;
          p.x += Math.cos(a) * v * dt; p.y += Math.sin(a) * v * dt;
          if (p.x < -40) p.x += W + 80; else if (p.x > W + 40) p.x -= W + 80;
          if (p.y < -40) p.y += H + 80; else if (p.y > H + 40) p.y -= H + 80;
        }
        const depth = p.z - FOCUS;
        const X = p.x + (par.x - .5) * -50 * depth;
        let Y = p.y + (par.y - .5) * -30 * depth - sy * depth * .3;
        Y = ((Y + 40) % (H + 80) + (H + 80)) % (H + 80) - 40;
        // the cursor or a finger nudges motes aside
        let tx = 0, ty = 0, ln = 0;
        if (ptr.k > .01) {
          const dx = X - px, dy = Y - py, d = Math.hypot(dx, dy);
          if (d < Rp) { const q = 1 - d / Rp; ln = q * q * ptr.k; const push = ln * (26 + 34 * p.z); tx = dx / (d + .001) * push; ty = dy / (d + .001) * push; }
        }
        p.ox += (tx - p.ox) * .12; p.oy += (ty - p.oy) * .12;
        SX[i] = X + p.ox; SY[i] = Y + p.oy; LN[i] = ln;
        CR[i] = core0 * (.55 + .9 * p.z) * p.sz;
        BL[i] = Math.min(bmax, Math.abs(depth) * dof);
        DB[i] = .3 + .7 * ss(0, .7, p.z);
      }

      for (const g of [cb, cf]) {
        g.setTransform(dpr, 0, 0, dpr, 0, 0);
        g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1;
        g.clearRect(0, 0, W, H);
        g.globalCompositeOperation = dark ? 'lighter' : 'source-over';
      }

      // motes: sharp in the focus plane, small bokeh discs in front of and behind it
      for (let i = 0; i < n; i++) {
        const p = P[i], core = CR[i], bl = BL[i], R = core + bl;
        const tw = .7 + .3 * Math.sin(t * p.tw + p.ph * 3);
        const g = p.z > SPLIT ? cf : cb, s = spr[p.tn];
        if (bl < core * .9) {
          const r = core * (dark ? 4 : 4.4);
          g.globalAlpha = Math.min(1, (dark ? .55 : .24) * DB[i] * tw + LN[i] * .35);
          g.drawImage(s.dot, SX[i] - r, SY[i] - r, 2 * r, 2 * r);
        } else {
          g.globalAlpha = Math.min(dark ? .3 : .14, (dark ? .45 : .18) * DB[i] * tw * Math.min(1, Math.pow(core / R, 1.1) * 1.8) + LN[i] * .15);
          g.drawImage(s.bokeh, SX[i] - R, SY[i] - R, 2 * R, 2 * R);
        }
      }
      if (!reduce && visible) raf = requestAnimationFrame(draw);
    };
    const kick = () => { if (!raf) raf = requestAnimationFrame(draw); };
    sprites(); resize();
    const mq = matchMedia('(prefers-color-scheme: dark)');
    if (mq.addEventListener) mq.addEventListener('change', () => { sprites(); kick(); });
    new MutationObserver(() => { sprites(); if (raf) cancelAnimationFrame(raf); raf = 0; draw(performance.now()); }).observe(root, { attributes: true, attributeFilter: ['data-theme'] });
    if (!reduce) {
      const at = (x, y) => { ptr.cx = x; ptr.cy = y; ptr.on = true; par.tx = x / innerWidth; par.ty = y / innerHeight; kick(); };
      window.addEventListener('pointermove', e => { if (e.pointerType === 'mouse') at(e.clientX, e.clientY); }, { passive: true });
      document.addEventListener('mouseleave', () => { ptr.on = false; });
      window.addEventListener('touchstart', e => { const p = e.touches[0]; if (p) at(p.clientX, p.clientY); }, { passive: true });
      window.addEventListener('touchmove', e => { const p = e.touches[0]; if (p) at(p.clientX, p.clientY); }, { passive: true });
      window.addEventListener('touchend', () => { ptr.on = false; }, { passive: true });
      window.addEventListener('touchcancel', () => { ptr.on = false; }, { passive: true });
    }
    if ('ResizeObserver' in window) new ResizeObserver(() => { resize(); kick(); }).observe(hero);
    window.addEventListener('resize', () => { resize(); kick(); });
    window.addEventListener('scroll', kick, { passive: true });
    if ('IntersectionObserver' in window) new IntersectionObserver(es => es.forEach(e => { visible = e.isIntersecting; if (visible) { last = performance.now(); kick(); } })).observe(hero);
    kick();
  })();

  /* ---------- portrait: a point cloud made of the photo's pixels ---------- */
  const frame = $('#frame');
  const canvas = $('canvas', frame);
  const img = $('img', frame);
  const hdr = $('.hdr');
  // the photos: the dark one is the file the <img> picked (size and format); the light one is its twin
  let base = null;
  const SRC = { src: img.getAttribute('src'), sets: $$('source', frame).map(s => s.getAttribute('srcset')) };
  const toLight = u => u.replace(/portrait-(?=\d)/g, 'portrait-light-');
  const lightOf = u => frame.dataset.light || (/^data:/.test(u) ? null : toLight(u));
  // the plain photo (seen when there is no WebGL) follows the theme as well
  const showImg = () => {
    if (!base || !lightOf(SRC.src || '')) return;
    const light = !/dark/.test(getComputedStyle(root).colorScheme || '');
    $$('source', frame).forEach((s, i) => s.setAttribute('srcset', light ? toLight(SRC.sets[i]) : SRC.sets[i]));
    img.setAttribute('src', light ? lightOf(SRC.src) : SRC.src);
  };
  const takeBase = () => { if (!base) base = img.currentSrc || img.src; showImg(); };
  new MutationObserver(showImg).observe(root, { attributes: true, attributeFilter: ['data-theme'] });
  let gl = null;
  try { gl = canvas.getContext('webgl', { alpha: true, premultipliedAlpha: true, antialias: false }); } catch (e) {}
  if (!gl) {
    frame.classList.add('nogl');
    if (img.complete && img.naturalWidth) takeBase(); else img.addEventListener('load', takeBase, { once: true });
    return;
  }

  const VS = `precision highp float;
attribute vec2 aPos;    // -1..1, y up
attribute vec4 aCol;    // the photo's colour and alpha at this point
attribute vec4 aRnd;    // seed, scatter direction
uniform float uTime, uReveal, uVel, uBand, uFit, uPx, uSpace, uCover, uInk;
uniform vec3 uTrail[10];  // recent cursor positions (clip space) and their strength
varying vec3 vCol;
varying float vA;
void main(){
  float lum = dot(aCol.rgb, vec3(.299, .587, .114));
  vec2 p = aPos;
  // idle: every point drifts inside its own cell, so the picture itself never warps
  p += vec2(sin(uTime * (.5 + aRnd.x * .7) + aRnd.y * 6.283), cos(uTime * (.7 + aRnd.z * .4) + aRnd.w * 6.283)) * uSpace * .4;

  // load: points fly in from a cloud, top rows first
  float delay = (.5 - aPos.y * .5) * .5 + aRnd.x * .3;
  float t = clamp((uReveal * 1.4 - delay) / .6, 0., 1.);
  t = 1. - pow(1. - t, 3.);
  p = mix(p + aRnd.yz * 1.3, p, t);

  vec2 sp = p * uFit;

  // hover: along the cursor's path points break loose like dust, each in its own direction, and settle back.
  // Nothing outside that path moves, and nothing is squeezed or stretched, so the face keeps its shape.
  float f = 0.;
  for (int i = 0; i < 10; i++) f = max(f, smoothstep(.36, 0., length(sp - uTrail[i].xy)) * uTrail[i].z);
  float k = f * f * (3. - 2. * f);
  vec2 away = sp - uTrail[0].xy;
  vec2 dir = normalize(mix(normalize(aRnd.yz + 1e-4), normalize(away + 1e-4), .3));
  sp += dir * (.035 + .12 * aRnd.x) * k;
  sp += vec2(sin(uTime * 1.3 + aRnd.x * 20.), cos(uTime * 1.1 + aRnd.w * 20.)) * .008 * k;

  // fast scroll: a light sparkle, a few cells at most
  sp += uVel * aRnd.yz * uSpace * uFit * 3.;

  float a = t * aCol.a * (1. - .4 * k);
  // the shirt dissolves toward the bottom and the sides, points twinkle
  a *= smoothstep(-1., -.6, aPos.y) * smoothstep(1., .86, abs(aPos.x));
  a *= .9 + .1 * sin(uTime * 1.7 + aRnd.x * 40.);

  gl_Position = vec4(sp, 0., 1.);
  gl_PointSize = max(1., uPx * uCover * (.8 + .35 * mix(lum, 1. - lum, uInk)) * (1. - .2 * k));
  vCol = aCol.rgb;
  vA = clamp(a, 0., 1.);
}`;
  const FS = `precision mediump float;
varying vec3 vCol;
varying float vA;
void main(){
  float r = length(gl_PointCoord - .5);
  float al = vA * (1. - smoothstep(.38, .5, r));
  if (al < .004) discard;
  gl_FragColor = vec4(vCol * al, al);
}`;

  const sh = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) { console.warn(gl.getShaderInfoLog(s)); return null; } return s; };
  const vs = sh(gl.VERTEX_SHADER, VS), fs = sh(gl.FRAGMENT_SHADER, FS);
  if (!vs || !fs) return;
  const prog = gl.createProgram();
  gl.attachShader(prog, vs); gl.attachShader(prog, fs); gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) { console.warn(gl.getProgramInfoLog(prog)); frame.classList.add('nogl'); return; }
  gl.useProgram(prog);
  gl.enable(gl.BLEND);
  gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);

  const A = { pos: gl.getAttribLocation(prog, 'aPos'), col: gl.getAttribLocation(prog, 'aCol'), rnd: gl.getAttribLocation(prog, 'aRnd') };
  const U = {};
  ['uTime', 'uReveal', 'uVel', 'uBand', 'uFit', 'uPx', 'uSpace', 'uCover', 'uInk', 'uTrail'].forEach(n => U[n] = gl.getUniformLocation(prog, n));

  let dark = 0;
  const readTheme = () => { dark = /dark/.test(getComputedStyle(root).colorScheme || '') ? 1 : 0; };
  readTheme();
  const mq = matchMedia('(prefers-color-scheme: dark)');
  if (mq.addEventListener) mq.addEventListener('change', () => onTheme());
  new MutationObserver(() => onTheme()).observe(root, { attributes: true, attributeFilter: ['data-theme'] });

  const CROP = { x: .08, y: .01, s: .84 };   // tighter framing: the head fills more of the frame
  // each theme has its own photo and its own point cloud; both stay in memory, so a switch only swaps buffers
  const clouds = {};                 // theme -> { buf, count, N }
  let count = 0, builtN = 0, shown = null;
  let job = null, pre = null;        // job: the cloud for the theme on screen; pre: the other theme's, built in the background
  const pixOk = {}, PIX = {};        // theme -> a plain copy of its photo (read pixel by pixel) / the promise of it
  const theme = () => dark ? 'dark' : 'light';
  const makeJob = (N, th) => {
    const c = document.createElement('canvas');
    c.width = N; c.height = N;
    const x = c.getContext('2d', { willReadFrequently: true });
    x.imageSmoothingEnabled = true; x.imageSmoothingQuality = 'high';
    const pix = pixOk[th], W = pix.naturalWidth, H = pix.naturalHeight;
    x.drawImage(pix, W * CROP.x, H * CROP.y, W * CROP.s, H * CROP.s, 0, 0, N, N);
    return { N, th, px: x.getImageData(0, 0, N, N).data, out: new Float32Array(N * N * 10), n: 0, j: 0, s: 20261023 };
  };
  const bind = th => {
    const c = clouds[th], st = 40;
    gl.bindBuffer(gl.ARRAY_BUFFER, c.buf);
    gl.enableVertexAttribArray(A.pos); gl.vertexAttribPointer(A.pos, 2, gl.FLOAT, false, st, 0);
    gl.enableVertexAttribArray(A.col); gl.vertexAttribPointer(A.col, 4, gl.FLOAT, false, st, 8);
    gl.enableVertexAttribArray(A.rnd); gl.vertexAttribPointer(A.rnd, 4, gl.FLOAT, false, st, 24);
    count = c.count; builtN = c.N; shown = th;
  };
  const stepJob = (jb, ms) => {        // true once that cloud is complete
    const t = performance.now(), { N, px, out } = jb;
    let { n, j, s } = jb;
    const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
    for (; j < N && performance.now() - t < ms; j++) for (let i = 0; i < N; i++) {
      const k = (j * N + i) * 4;
      const r = px[k] / 255, g = px[k + 1] / 255, b = px[k + 2] / 255, al = px[k + 3] / 255;
      const q0 = rnd(), q1 = rnd(), q2 = rnd(), q3 = rnd(), q4 = rnd(), q5 = rnd();
      if (al < .04) continue;   // transparent background: no point
      out[n++] = ((i + .5 + (q4 - .5) * .25) / N) * 2 - 1;
      out[n++] = 1 - ((j + .5 + (q5 - .5) * .25) / N) * 2;
      out[n++] = r; out[n++] = g; out[n++] = b; out[n++] = al;
      out[n++] = q0; out[n++] = q1 * 2 - 1; out[n++] = q2 * 2 - 1; out[n++] = q3 * 2 - 1;
    }
    Object.assign(jb, { n, j, s });
    if (j < N) return false;
    const c = clouds[jb.th] || (clouds[jb.th] = { buf: gl.createBuffer() });
    gl.bindBuffer(gl.ARRAY_BUFFER, c.buf);
    gl.bufferData(gl.ARRAY_BUFFER, out.subarray(0, n), gl.STATIC_DRAW);
    c.count = n / 10; c.N = N;
    if (jb.th === theme()) bind(jb.th);
    else if (shown) gl.bindBuffer(gl.ARRAY_BUFFER, clouds[shown].buf);
    return true;
  };

  const loadPix = th => PIX[th] || (PIX[th] = new Promise(res => {
    const pix = new Image();
    const done = () => { pixOk[th] = pix; res(pix); };
    pix.onload = () => pix.decode ? pix.decode().then(done, done) : done();
    pix.src = th === 'dark' ? base : (lightOf(base) || base);
  }));
  // the other theme's cloud: after the intro it is built 3 ms per frame, so the switch finds it ready
  const prebuild = () => {
    const th = dark ? 'light' : 'dark';
    if (clouds[th] || pre || !builtN) return;
    loadPix(th).then(() => {
      if (clouds[th] || pre || theme() === th || !builtN) return;
      try { pre = makeJob(builtN, th); } catch (e) { console.warn(e); }
      kick();
    });
  };
  window.addEventListener('yb:warm', prebuild);

  let ready = false, visible = true, raf = 0;
  let reveal = reduce ? 1 : 0, revealT0 = null;
  // a short trail of cursor (or finger) positions; each one fades, so the dust settles behind the cursor
  const TRAIL = 10, trail = new Float32Array(TRAIL * 3);
  for (let i = 0; i < TRAIL; i++) trail[i * 3] = trail[i * 3 + 1] = 9;
  let over = false, head = null;
  let vel = 0, lastY = window.scrollY;
  const t0 = performance.now();

  window.addEventListener('yb:in', () => { revealT0 = performance.now() + 100; kick(); });
  if (root.classList.contains('is-in')) revealT0 = performance.now();

  const touchAt = (cx, cy) => {
    const r = canvas.getBoundingClientRect();
    const x = ((cx - r.left) / r.width) * 2 - 1, y = 1 - ((cy - r.top) / r.height) * 2;
    over = true;
    // trail[0] is always the live position; older samples shift down once the cursor has moved far enough
    if (!head || Math.hypot(x - head[0], y - head[1]) > .07) {
      trail.copyWithin(3, 0, (TRAIL - 1) * 3);
      head = [x, y];
    }
    trail[0] = x; trail[1] = y; trail[2] = 1;
    kick();
  };
  const leave = () => { over = false; head = null; };
  if (!reduce) {
    frame.addEventListener('pointermove', e => touchAt(e.clientX, e.clientY));
    frame.addEventListener('pointerleave', leave);
    frame.addEventListener('touchstart', e => { const p = e.touches[0]; if (p) touchAt(p.clientX, p.clientY); }, { passive: true });
    frame.addEventListener('touchmove', e => { const p = e.touches[0]; if (p) touchAt(p.clientX, p.clientY); }, { passive: true });
    frame.addEventListener('touchend', leave, { passive: true });
    frame.addEventListener('touchcancel', leave, { passive: true });
  }

  let warmed = false;
  const draw = (now, sync) => {
    raf = 0;
    if (!ready) return;
    if (root.classList.contains('vt-run')) { raf = requestAnimationFrame(draw); return; }     // theme reveal running
    const r = canvas.getBoundingClientRect();
    const fr = frame.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = Math.max(1, Math.round(r.width * dpr)), h = Math.max(1, Math.round(r.height * dpr));
    if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; gl.viewport(0, 0, w, h); }
    // one point per ~1.75 device pixels: very small dots, high detail
    const N = Math.max(220, Math.min(720, Math.round(fr.width * dpr / 1.75)));
    const th = theme(), have = clouds[th];
    if (job && job.th !== th) job = null;                     // the theme changed while its cloud was being built
    if (have && shown !== th) bind(th);
    if (!job && (!have || Math.abs(N - have.N) / have.N > .12)) {
      if (pre && pre.th === th) { job = pre; pre = null; }    // this theme's background build was under way: finish it
      else if (pixOk[th]) {
        try { job = makeJob(N, th); }
        catch (e) { console.warn(e); ready = false; frame.classList.remove('gl'); frame.classList.add('nogl'); return; }
      } else loadPix(th).then(kick);                           // its photo is still on the way; the current cloud stays
    }
    if (job) {
      const first = !builtN;
      if (stepJob(job, sync ? 1e9 : 8)) {
        job = null;
        // the reveal starts when the cloud is complete, not part-way through
        if (first && revealT0 !== null) revealT0 = Math.max(revealT0, performance.now() + 60);
      } else if (first) { raf = requestAnimationFrame(draw); return; }   // nothing to draw yet
    } else if (pre && stepJob(pre, 3)) pre = null;
    if (!count) return;

    const time = reduce ? 0 : (now - t0) / 1000;
    const y = window.scrollY, dy = y - lastY; lastY = y;
    if (!reduce) vel += (Math.max(-1, Math.min(1, dy / 70)) - vel) * .12;
    for (let i = over ? 1 : 0; i < TRAIL; i++) trail[i * 3 + 2] *= .955;

    if (!reduce && revealT0 !== null) reveal = Math.max(0, Math.min(1, (now - revealT0) / 2600));
    else if (!reduce) reveal = 0;
    if (reveal >= 1 && !warmed) { warmed = true; prebuild(); }   // after the intro: get the other theme ready

    const fit = fr.width / r.width;
    const hb = hdr.getBoundingClientRect().bottom;
    const band = reduce ? 10 : 1 - 2 * (hb + 36 - r.top) / r.height;

    gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
    gl.uniform1f(U.uTime, time);
    gl.uniform1f(U.uReveal, reveal);
    gl.uniform1f(U.uVel, vel);
    gl.uniform1f(U.uBand, band);
    gl.uniform1f(U.uFit, fit);
    gl.uniform1f(U.uPx, (w * fit / builtN) * 1.0);
    gl.uniform1f(U.uSpace, 2 / builtN);
    gl.uniform1f(U.uCover, dark ? 1 : 1.9);   // light page: fuller dots so the face does not wash out
    gl.uniform1f(U.uInk, dark ? 0 : 1);
    gl.uniform3fv(U.uTrail, trail);
    gl.drawArrays(gl.POINTS, 0, count);

    if (!reduce && visible) raf = requestAnimationFrame(draw);
  };
  const kick = () => { if (!raf && ready) raf = requestAnimationFrame(draw); };

  if ('IntersectionObserver' in window) {
    new IntersectionObserver(es => es.forEach(e => { visible = e.isIntersecting; if (visible) kick(); }), { rootMargin: '160px 0px' }).observe(frame);
  }
  window.addEventListener('scroll', kick, { passive: true });
  window.addEventListener('resize', kick);
  if ('ResizeObserver' in window) new ResizeObserver(kick).observe(frame);

  const go = () => {
    // if the photo arrived after the intro started, start the particle reveal now instead of mid-way
    if (revealT0 !== null) revealT0 = Math.max(revealT0, performance.now() + 60);
    try { ready = true; frame.classList.remove('nogl'); frame.classList.add('gl'); kick(); }
    catch (e) { console.warn(e); frame.classList.remove('gl'); frame.classList.add('nogl'); }
  };
  // the <img> picks the file (srcset), but reports a density-corrected size; the cloud is built from a plain
  // copy of that same file (already loaded, so it comes from the cache), whose size is its real pixel size
  const startPortrait = () => {
    const begin = () => { takeBase(); loadPix(theme()).then(go); };
    if (img.complete && img.naturalWidth) begin();
    else img.addEventListener('load', begin, { once: true });
  };
  // a theme switch: the new theme's cloud is drawn at once (finished on the spot if it is not ready yet)
  const onTheme = () => {
    readTheme();
    if (!ready) return;
    const th = theme();
    if (pre && pre.th === th) { while (!stepJob(pre, 1e9)); pre = null; }
    if (raf) cancelAnimationFrame(raf);
    raf = 0;
    draw(performance.now(), true);
  };
  // Opened straight from disk (file://), a browser won't let the canvas read a local photo's pixels.
  // The hosting build carries the photo once more as a small script that is only fetched in that case.
  if (location.protocol === 'file:') {
    const s = document.createElement('script');
    s.src = new URL('../img/portrait-local.js', document.currentScript.src).href;
    s.onload = () => { if (window.__portraitLight) frame.dataset.light = window.__portraitLight; if (window.__portrait) { $$('source', frame).forEach(x => x.remove()); img.src = window.__portrait; } startPortrait(); };
    s.onerror = startPortrait;
    document.head.appendChild(s);
  } else startPortrait();
})();
