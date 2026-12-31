{
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const store = {
    get(k) { try { return localStorage.getItem(k); } catch (e) { return null; } },
    set(k, v) { try { localStorage.setItem(k, v); } catch (e) {} }
  };

  // Nav border once the page scrolls
  const nav = $('.nav');
  if (nav) {
    const onScroll = () => nav.classList.toggle('on', scrollY > 8);
    addEventListener('scroll', onScroll, { passive: true });
    onScroll();

    // Phones: the menu
    // the header steps aside on the way down and comes back on the first scroll up
    let last = Math.max(0, scrollY), run = 0;
    const up = v => document.documentElement.classList.toggle('nav-up', v);
    // wide screens keep the logo: the pill shrinks to its width
    const brand = $('.brand', nav);
    new ResizeObserver(() => nav.style.setProperty('--lw', brand.offsetWidth + 46 + 'px')).observe(brand);
    addEventListener('scroll', () => {
      const y = Math.min(Math.max(0, scrollY), document.documentElement.scrollHeight - innerHeight), d = y - last;
      last = y;
      if (!d) return;
      run = Math.sign(d) === Math.sign(run) ? run + d : d;
      if (y < 140 || nav.classList.contains('open')) up(false);
      else if (run > 14) up(!nav.matches(':focus-within') || !nav.querySelector(':focus-visible'));
      else if (run < -6) up(false);
    }, { passive: true });
    nav.addEventListener('focusin', e => { if (e.target.matches(':focus-visible')) up(false); });
    const mb = $('.mb', nav);
    const setMenu = o => { nav.classList.toggle('open', o); mb.setAttribute('aria-expanded', o); };
    mb.addEventListener('click', () => setMenu(!nav.classList.contains('open')));
    $$('.menu a', nav).forEach(a => a.addEventListener('click', () => setMenu(false)));
    document.addEventListener('pointerdown', e => { if (!nav.contains(e.target)) setMenu(false); });
    nav.addEventListener('focusout', e => { if (e.relatedTarget && !nav.contains(e.relatedTarget)) setMenu(false); });
    addEventListener('keydown', e => { if (e.key === 'Escape' && nav.classList.contains('open')) { setMenu(false); mb.focus(); } });
    matchMedia('(min-width:721px)').addEventListener('change', () => setMenu(false));
  }

  // Lightbox for real screens
  const lb = document.createElement('div');
  lb.className = 'lb';
  lb.setAttribute('role', 'dialog');
  lb.setAttribute('aria-label', 'Full-size screen');
  lb.innerHTML = '<button type="button">Close</button><img alt="">';
  document.body.appendChild(lb);
  const lbImg = $('img', lb);
  const closeLb = () => { lb.classList.remove('open'); document.body.style.overflow = ''; };
  lb.addEventListener('click', closeLb);
  addEventListener('keydown', e => { if (e.key === 'Escape') closeLb(); });
  document.addEventListener('click', e => {
    const z = e.target.closest('.zoomable');
    if (!z || z.closest('.canvas')) return;
    const img = z.tagName === 'IMG' ? z : ($$('img', z).find(i => !i.hidden) || $('img', z));
    if (!img) return;
    lbImg.src = z.dataset.full || img.currentSrc || img.src;
    lbImg.alt = img.alt;
    lb.classList.add('open');
    document.body.style.overflow = 'hidden';
  });

  // Annotation pins <-> notes
  $$('[data-anno]').forEach(box => {
    const pins = $$('.pin', box), notes = $$('.notes li', box);
    const hot = (n, on) => {
      pins.forEach(p => p.classList.toggle('hot', on && p.dataset.n === n));
      notes.forEach(l => l.classList.toggle('hot', on && l.dataset.n === n));
    };
    [...pins, ...notes].forEach(el => {
      el.addEventListener('mouseenter', () => hot(el.dataset.n, true));
      el.addEventListener('mouseleave', () => hot(el.dataset.n, false));
      el.addEventListener('focus', () => hot(el.dataset.n, true));
      el.addEventListener('blur', () => hot(el.dataset.n, false));
    });
  });

  // Tabs that swap real screens
  $$('[data-tabs]').forEach(t => {
    const tabs = $$('[role=tab]', t);
    const pick = tab => {
      tabs.forEach(b => {
        const on = b === tab;
        b.setAttribute('aria-selected', on);
        b.tabIndex = on ? 0 : -1;
        const p = document.getElementById(b.getAttribute('aria-controls'));
        if (p) p.hidden = !on;
      });
    };
    tabs.forEach((b, i) => {
      b.addEventListener('click', () => pick(b));
      b.addEventListener('keydown', e => {
        const d = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
        if (!d) return;
        const n = tabs[(i + d + tabs.length) % tabs.length];
        pick(n); n.focus(); e.preventDefault();
      });
    });
  });

  // Steppers: a sequence of real screens with a note per step
  $$('[data-steps]').forEach(s => {
    const items = $$('[data-step]', s), notes = $$('[data-note]', s);
    const prev = $('[data-prev]', s), next = $('[data-next]', s), count = $('[data-count]', s);
    const dots = $$('[data-go]', s);
    let i = 0;
    const show = n => {
      i = Math.max(0, Math.min(items.length - 1, n));
      items.forEach((el, k) => el.hidden = k !== i);
      notes.forEach((el, k) => el.hidden = k !== i);
      dots.forEach(d => d.setAttribute('aria-pressed', +d.dataset.go === i));
      if (prev) prev.disabled = i === 0;
      if (next) next.disabled = i === items.length - 1;
      if (count) count.textContent = `${i + 1} of ${items.length}`;
    };
    prev && prev.addEventListener('click', () => show(i - 1));
    next && next.addEventListener('click', () => show(i + 1));
    dots.forEach(d => d.addEventListener('click', () => show(+d.dataset.go)));
    show(0);
  });

  // Figma vs code comparison: drag anywhere but on the working controls
  $$('.cmp').forEach(c => {
    const r = $('input', c), set = v => { r.value = v; c.style.setProperty('--x', r.value + '%'); };
    r.addEventListener('input', () => set(r.value));
    let on = false;
    const to = e => { const b = c.getBoundingClientRect(); set((e.clientX - b.left) / b.width * 100); };
    c.addEventListener('pointerdown', e => {
      const b = c.getBoundingClientRect(), near = Math.abs(e.clientX - b.left - b.width * r.value / 100) < 26;
      if (e.button || (e.target.closest('button') && !near)) return;
      on = true; c.setPointerCapture(e.pointerId); to(e);
    });
    c.addEventListener('pointermove', e => on && to(e));
    ['pointerup', 'pointercancel'].forEach(k => c.addEventListener(k, () => { on = false; }));

    const opts = $$('.code .v-o', c), me = $('.code .me', c);
    const vote = o => { opts.forEach(x => { const s = x === o; x.classList.toggle('on', s); x.setAttribute('aria-checked', s); x.tabIndex = s ? 0 : -1; }); $('.v-a', o).append(me); };
    opts.forEach((o, i) => {
      o.tabIndex = o.classList.contains('on') ? 0 : -1;
      o.addEventListener('click', () => vote(o));
      o.addEventListener('keydown', e => {
        const d = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 }[e.key];
        if (!d) return;
        e.preventDefault(); const n = opts[(i + d + opts.length) % opts.length]; vote(n); n.focus();
      });
    });
    const v = $('.fig .vote', c), sz = $('.sz', c);
    v && new ResizeObserver(() => { sz.textContent = v.offsetWidth + ' × ' + v.offsetHeight; }).observe(v);
  });

  // Case study: scroll spy + read/skim toggle
  const toc = $('.toc');
  if (toc) {
    const links = $$('ol a', toc);
    const secs = links.map(a => document.getElementById(a.hash.slice(1))).filter(Boolean);
    let going = null, idle = 0;
    const mark = id => links.forEach(a => {
      const on = a.hash === '#' + id;
      a.classList.toggle('on', on);
      if (on && matchMedia('(max-width:960px)').matches) { const ol = a.closest('ol'); ol.scrollTo({ left: a.offsetLeft - ol.offsetLeft - ol.clientWidth / 2 + a.offsetWidth / 2, behavior: going || reduce ? 'auto' : 'smooth' }); }
    });
    const spy = new IntersectionObserver(es => {
      if (going) return;
      es.forEach(e => e.isIntersecting && mark(e.target.id));
    }, { rootMargin: '-30% 0px -60% 0px' });
    // a clicked link stays marked until the page has stopped on its section
    const land = () => { if (!going) return; const el = going; going = null; const y = scrollY; el.scrollIntoView({ block: 'start', behavior: 'instant' }); if (Math.abs(scrollY - y) < 3) scrollTo({ top: y, behavior: 'instant' }); };
    const wait = () => { clearTimeout(idle); idle = setTimeout(land, 160); };
    addEventListener('scroll', () => going && wait(), { passive: true });
    ['wheel', 'touchstart', 'keydown'].forEach(k => addEventListener(k, () => { going = null; clearTimeout(idle); }, { passive: true }));
    links.forEach(a => a.addEventListener('click', e => {
      const el = document.getElementById(a.hash.slice(1));
      if (!el || e.metaKey || e.ctrlKey || e.shiftKey) return;
      e.preventDefault();
      going = el; mark(el.id);
      el.scrollIntoView({ block: 'start', behavior: reduce ? 'instant' : 'smooth' });
      clearTimeout(idle); idle = setTimeout(land, 400);
      try { history.replaceState(null, '', a.hash); } catch (_) {}
    }));
    secs.forEach(s => spy.observe(s));
    const modeBtns = $$('[data-mode]', toc);
    const setMode = m => {
      document.body.classList.toggle('skim', m === 'skim');
      modeBtns.forEach(b => b.setAttribute('aria-pressed', b.dataset.mode === m));
      store.set('cs-mode', m);
    };
    modeBtns.forEach(b => b.addEventListener('click', () => setMode(b.dataset.mode)));
    setMode(store.get('cs-mode') === 'skim' ? 'skim' : 'read');
  }

  // Rows that scroll sideways on small screens: the edge fades while there is more
  $$('[data-hs]').forEach(r => {
    const upd = () => {
      const max = r.scrollWidth - r.clientWidth;
      r.classList.toggle('ml', max >= 5 && r.scrollLeft >= 5);
      r.classList.toggle('mr', max >= 5 && r.scrollLeft <= max - 5);
    };
    r.addEventListener('scroll', upd, { passive: true });
    new ResizeObserver(upd).observe(r);
    upd();
  });

  // Results count up from zero, once, when they come into view
  if (!reduce && 'IntersectionObserver' in window) {
    const runs = new Map();
    const io = new IntersectionObserver(es => {
      es.filter(e => e.isIntersecting).forEach((e, i) => { io.unobserve(e.target); setTimeout(runs.get(e.target), i * 110); });
    }, { threshold: .6 });
    $$('.res .n, .p-res li > b, .p-store dd, .q-hund figcaption b, .q-big').forEach(el => {
      const node = [...el.childNodes].find(n => n.nodeType === 3 && /\d/.test(n.data));
      if (!node) return;
      const full = node.data, m = full.match(/\d[\d,]*(?:\.\d+)?/);
      const end = +m[0].replace(/,/g, ''), dec = (m[0].split('.')[1] || '').length;
      const show = v => { node.data = full.slice(0, m.index) + v.toLocaleString('en-US', { minimumFractionDigits: dec, maximumFractionDigits: dec }) + full.slice(m.index + m[0].length); };
      let raf = 0;
      const finish = () => { cancelAnimationFrame(raf); node.data = full; el.style.minWidth = ''; };
      el.style.minWidth = el.getBoundingClientRect().width + 'px';
      show(0);
      runs.set(el, () => {
        const t0 = performance.now(), dur = 1500;
        const step = t => {
          const k = Math.min(1, Math.max(0, (t - t0) / dur));
          if (k === 1) return finish();
          show(end * (1 - (1 - k) ** 3));
          raf = requestAnimationFrame(step);
        };
        raf = requestAnimationFrame(step);
      });
      addEventListener('beforeprint', finish);
      io.observe(el);
    });
  }

  // Copy email
  $$('[data-copy]').forEach(b => b.addEventListener('click', async () => {
    const o = $('[data-lab]', b);
    let ok = true;
    try { await navigator.clipboard.writeText(b.dataset.copy); }
    catch (e) { const r = document.createRange(); r.selectNodeContents($('b', b)); const s = getSelection(); s.removeAllRanges(); s.addRange(r); ok = document.execCommand('copy'); }
    o.textContent = ok ? 'Copied' : 'Selected';
    clearTimeout(b._t); b._t = setTimeout(() => { o.textContent = 'Copy'; }, 1800);
  }));

  // Home: the work canvas, drag to pan
  const cv = $('#canvas');
  if (cv) {
    const board = $('.board', cv);
    let x = 0, y = 0, sx = 0, sy = 0, px = 0, py = 0, down = false, moved = false, scale = 1;
    const zoomOut = $('#zoomOut'), zoomIn = $('#zoomIn'), zl = $('#zoomLevel');
    const clamp = () => {
      const bw = board.offsetWidth * scale, bh = board.offsetHeight * scale;
      const cw = cv.clientWidth, ch = cv.clientHeight;
      x = Math.min(0, Math.max(cw - bw, x));
      y = Math.min(0, Math.max(Math.min(0, ch - bh), y));
    };
    const apply = (anim) => {
      clamp();
      board.style.transition = anim && !reduce ? 'transform .45s cubic-bezier(.2,.8,.2,1)' : 'none';
      board.style.transform = `translate(${x}px,${y}px) scale(${scale})`;
      if (zl) zl.textContent = Math.round(scale * 100) + '%';
    };
    const fit = () => { scale = matchMedia('(max-width:720px)').matches ? 0.5 : cv.clientWidth < 1000 ? 0.62 : 0.8; x = 0; y = 0; apply(false); };
    cv.addEventListener('pointerdown', e => {
      if (e.button !== 0 || e.target.closest('.canvas-ui')) return;
      down = true; moved = false; sx = e.clientX; sy = e.clientY; px = x; py = y;
      cv.setPointerCapture(e.pointerId); cv.classList.add('grab');
    });
    cv.addEventListener('pointermove', e => {
      if (!down) return;
      const dx = e.clientX - sx, dy = e.clientY - sy;
      if (Math.abs(dx) + Math.abs(dy) > 4) moved = true;
      x = px + dx; y = py + dy; apply(false);
    });
    const up = e => {
      if (!down) return;
      down = false; cv.classList.remove('grab');
      if (!moved) {
        const el = document.elementFromPoint(e.clientX, e.clientY);
        const f = el && el.closest('.fr[data-href]');
        if (f) location.href = f.dataset.href;
      }
    };
    cv.addEventListener('pointerup', up);
    cv.addEventListener('pointercancel', () => { down = false; cv.classList.remove('grab'); });
    cv.addEventListener('keydown', e => {
      const k = { ArrowLeft: [80, 0], ArrowRight: [-80, 0], ArrowUp: [0, 80], ArrowDown: [0, -80] }[e.key];
      if (!k) return;
      x += k[0]; y += k[1]; apply(true); e.preventDefault();
    });
    const zoom = f => {
      const cw = cv.clientWidth / 2, ch = cv.clientHeight / 2;
      const ns = Math.min(1.2, Math.max(0.35, +(scale * f).toFixed(2)));
      x = cw - (cw - x) * ns / scale; y = ch - (ch - y) * ns / scale; scale = ns; apply(true);
    };
    zoomOut && zoomOut.addEventListener('click', () => zoom(0.8));
    zoomIn && zoomIn.addEventListener('click', () => zoom(1.25));
    const fitBtn = $('#zoomFit');
    fitBtn && fitBtn.addEventListener('click', () => { fit(); });
    $$('.fr[data-href]', board).forEach(f => {
      f.tabIndex = 0;
      f.setAttribute('role', 'link');
      f.addEventListener('keydown', e => { if (e.key === 'Enter') location.href = f.dataset.href; });
    });
    const cvRO = new ResizeObserver(() => apply(false));
    cvRO.observe(cv);
    fit();
  }

  // Home: which draft would you ship?
  const game = $('#drafts');
  if (game) {
    const figs = $$('.dr', game), out = $('#verdict'), reveal = $('#revealAll');
    const say = (f) => {
      const keep = f.classList.contains('keep');
      out.innerHTML = '';
      const h = document.createElement('p');
      h.className = 'vh';
      h.textContent = f.dataset.h;
      const p = document.createElement('p');
      p.textContent = f.dataset.why;
      out.append(h, p);
      out.classList.toggle('good', keep);
    };
    figs.forEach(f => {
      const b = $('.pk', f);
      b.addEventListener('click', () => {
        figs.forEach(o => o.classList.toggle('chosen', o === f));
        game.classList.add('played');
        say(f);
      });
    });
    reveal && reveal.addEventListener('click', () => {
      game.classList.add('played', 'all');
      reveal.setAttribute('aria-pressed', 'true');
    });
  }


  // Pattern pickers: a button per question, a matching answer panel
  $$('.pick, [data-pick]').forEach(p => {
    const qs = $$('[data-k]', p), as = $$('[data-a]', p);
    const show = k => { qs.forEach(b => b.setAttribute('aria-pressed', b.dataset.k === k)); as.forEach(a => a.hidden = a.dataset.a !== k); };
    qs.forEach(b => b.addEventListener('click', () => show(b.dataset.k)));
    if (qs[0]) show(p.dataset.default || qs[0].dataset.k);
  });

  // Hero: a field of dots, from a hundred drafts to one system to the shamrock
  const field = $('#field');
  if (field) {
    const cv = $('canvas', field), ctx = cv.getContext('2d');
    const LEAVES = ['M27.6393 0.580191C35.6259 5.24074 24.6686 15.6394 21.0618 18.7655C20.4342 19.3094 19.5281 19.3094 18.9005 18.7655C15.2937 15.6394 4.33638 5.24075 12.323 0.580232C16.696 -1.97154 19.9812 4.72049 19.9812 4.72049C19.9812 4.72049 23.2664 -1.97156 27.6393 0.580191Z',
      'M0.653522 16.906C2.76845 8.04712 15.4927 15.6265 19.4049 18.2023C20.0856 18.6505 20.3377 19.5115 20.0062 20.256C18.1007 24.535 11.4728 37.7797 4.91431 31.46C1.32336 27.9998 6.63649 23.0551 6.63649 23.0551C6.63649 23.0551 -0.50445 21.7564 0.653522 16.906Z',
      'M39.4103 16.9053C37.2948 8.04663 24.5711 15.6268 20.659 18.2029C19.9783 18.6511 19.7263 19.5122 20.0579 20.2567C21.9637 24.5355 28.5925 37.7798 35.1505 31.4597C38.7412 27.9993 33.4278 23.0549 33.4278 23.0549C33.4278 23.0549 40.5686 21.7557 39.4103 16.9053Z'];
    const STEM = 'M19.945 22.0713L19.945 28.3976C19.945 32.4779 18.7615 36.4705 16.5379 39.8916L15.8803 40.9034';
    let W = 0, H = 0, dpr = 1, pts = [], mode = 'drafts', auto = true, raf = 0, t0 = 0;
    const sample = () => {
      // points inside the shamrock, on a grid, in a 0..1 square
      const S = 220, o = document.createElement('canvas'); o.width = o.height = S;
      const c = o.getContext('2d'); const k = S / 46; c.setTransform(k, 0, 0, k, (S - 41 * k) / 2, (S - 43 * k) / 2);
      LEAVES.forEach(d => c.fill(new Path2D(d)));
      c.lineWidth = 4.2; c.lineCap = 'round'; c.stroke(new Path2D(STEM));
      const data = c.getImageData(0, 0, S, S).data, out = [];
      const step = 7.2;
      for (let y = step / 2; y < S; y += step) for (let x = step / 2; x < S; x += step) {
        if (data[((y | 0) * S + (x | 0)) * 4 + 3] > 128) out.push([x / S, y / S]);
      }
      return out;
    };
    const shape = sample();
    const N = shape.length;
    const cols = Math.ceil(Math.sqrt(N * 1.25)), rows = Math.ceil(N / cols);
    const rnd = (a, b) => a + Math.random() * (b - a);
    pts = shape.map((sp, i) => ({
      x: rnd(.04, .96), y: rnd(.04, .9), vx: rnd(-1, 1), vy: rnd(-1, 1),
      d: [rnd(.04, .96), rnd(.04, .9)],
      g: [.12 + (i % cols) / (cols - 1) * .76, .1 + Math.floor(i / cols) / Math.max(1, rows - 1) * .72],
      s: [.08 + sp[0] * .84, .02 + sp[1] * .84], blue: Math.random() < .08
    }));
    // keep the grid ordered by position so dots travel short distances
    const size = () => {
      const r = cv.getBoundingClientRect(); dpr = Math.min(2, devicePixelRatio || 1);
      W = r.width; H = r.height; cv.width = W * dpr; cv.height = H * dpr; ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    const target = p => mode === 'ship' ? p.s : mode === 'system' ? p.g : p.d;
    const draw = (now) => {
      const tt = (now - t0) / 1000;
      ctx.clearRect(0, 0, W, H);
      const ease = reduce ? 1 : .07;
      pts.forEach((p, i) => {
        let [tx, ty] = target(p);
        if (mode === 'drafts' && !reduce) { tx += Math.sin(tt * .6 + i) * .012; ty += Math.cos(tt * .5 + i * 1.3) * .012; }
        p.x += (tx - p.x) * ease; p.y += (ty - p.y) * ease;
        const r = mode === 'ship' ? 2.6 : mode === 'system' ? 2.1 : 1.9;
        ctx.fillStyle = mode === 'ship' ? '#2727FF' : p.blue ? '#2727FF' : mode === 'system' ? '#A9ACC9' : '#C3C5DA';
        ctx.beginPath(); ctx.arc(p.x * W, p.y * H, r, 0, Math.PI * 2); ctx.fill();
      });
      if (mode === 'system') {
        ctx.strokeStyle = 'rgba(39,39,255,.18)'; ctx.lineWidth = 1;
        ctx.strokeRect(W * .09, H * .07, W * .82, H * .78);
      }
      raf = requestAnimationFrame(draw);
    };
    const btns = $$('[data-mode]', field);
    const set = m => { mode = m; btns.forEach(b => b.setAttribute('aria-pressed', b.dataset.mode === m)); };
    btns.forEach(b => b.addEventListener('click', () => { auto = false; set(b.dataset.mode); }));
    const order = ['drafts', 'system', 'ship'];
    if (!reduce) setInterval(() => { if (auto && !document.hidden) set(order[(order.indexOf(mode) + 1) % 3]); }, 3800);
    else set('ship');
    new ResizeObserver(size).observe(cv); size();
    const io = new IntersectionObserver(es => es.forEach(e => {
      if (e.isIntersecting) { if (!raf) { t0 = performance.now(); raf = requestAnimationFrame(draw); } }
      else { cancelAnimationFrame(raf); raf = 0; }
    }));
    io.observe(field);
  }

  // Selected work: arrows move between the highlighted case studies
  const hlt = $('#hltabs');
  if (hlt) {
    const tabs = $$('[role=tab]', hlt);
    const go = d => { const i = tabs.findIndex(t => t.getAttribute('aria-selected') === 'true'); tabs[(i + d + tabs.length) % tabs.length].click(); };
    $('#hlPrev') && $('#hlPrev').addEventListener('click', () => go(-1));
    $('#hlNext') && $('#hlNext').addEventListener('click', () => go(1));
  }

  // More work: filter chips and a scrolling row
  const row = $('#mwRow');
  if (row) {
    const cards = $$('.mw', row), chips = $$('.chipsf [data-f]');
    chips.forEach(c => c.addEventListener('click', () => {
      chips.forEach(x => x.setAttribute('aria-pressed', x === c));
      cards.forEach(k => k.hidden = !(c.dataset.f === 'all' || k.dataset.tags.split(' ').includes(c.dataset.f)));
      row.scrollTo({ left: 0 });
    }));
    const by = d => row.scrollBy({ left: d * (cards[0].offsetWidth + 24), behavior: reduce ? 'auto' : 'smooth' });
    $('#mwPrev').addEventListener('click', () => by(-1));
    $('#mwNext').addEventListener('click', () => by(1));
  }

  // Hero: a design canvas behind the opening. A dot grid lights up in blue around the
  // pointer, or wanders slowly on its own.
  const wv = $('#waves');
  if (wv) {
    const cv = $('canvas', wv), ctx = cv.getContext('2d');
    const hero = wv.parentElement;
    const G = 24;
    const names = ['Aspire / Skill map', 'IEP / Run mode', 'IEP / Live vote', 'Discover / AI agents', 'Discover / Page builder', 'MEDAD / Departments', 'MEDAD / Deactivate', 'Pylon / Home', 'Pylon / Transfer charge', 'Qardy / Homepage', 'Aspire / MAIA', 'IEP / Approval'];
    let W = 0, H = 0, dpr = 1, raf = 0, last = 0, ni = 0;
    let mx = null, my = null, sx = 0, sy = 0;
    const frames = [];
    const size = () => {
      const r = wv.getBoundingClientRect(); dpr = Math.min(2, devicePixelRatio || 1);
      W = r.width; H = r.height; cv.width = W * dpr; cv.height = H * dpr; ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      if (!sx) { sx = W * .72; sy = H * .5; }
      if (reduce) draw(0);
    };
    // places a frame must stay clear of: the text column and the dot field
    const blocked = () => {
      const o = wv.getBoundingClientRect(), out = [];
      [...hero.querySelectorAll('.hero-g > div:first-child > *, .hero h1 em, .modes'), hero.querySelector('#field canvas')].forEach(el => {
        if (!el) return; const r = el.getBoundingClientRect(), pad = 18;
        // measure text by its lines, not its box, so the space beside short lines stays usable
        let right = r.right;
        if (el.tagName === 'P' || el.tagName === 'H1') { const rg = document.createRange(); rg.selectNodeContents(el); right = Math.max(...[...rg.getClientRects()].map(c => c.right)); }
        out.push([r.left - o.left - pad, r.top - o.top - pad, right - o.left + pad, r.bottom - o.top + pad]);
      });
      frames.forEach(f => out.push([f.x - 30, f.y - 40, f.x + f.w + 30, f.y + f.h + 30]));
      return out;
    };
    const spawn = (now, force) => {
      const bl = blocked();
      for (let k = 0; k < 80; k++) {
        const w = G * (3 + Math.floor(Math.random() * 6)), h = G * (2 + Math.floor(Math.random() * 4));
        const x = Math.round((Math.random() * (W - w - 40) + 20) / G) * G, y = Math.round((Math.random() * (H * .76 - h) + H * .14) / G) * G;
        if (bl.some(b => x - 6 < b[2] && x + w + 6 > b[0] && y - 24 < b[3] && y + h + 30 > b[1])) continue;
        frames.push({ x, y, w, h, t0: force ? now - 1600 : now, life: 6200 + Math.random() * 2200, name: names[ni++ % names.length] });
        return;
      }
    };
    const ease = v => 1 - Math.pow(1 - Math.min(1, Math.max(0, v)), 3);
    const draw = (now) => {
      ctx.clearRect(0, 0, W, H);
      // the spotlight follows the pointer, or wanders slowly on its own
      const tx = mx ?? W * (.62 + .22 * Math.sin(now / 5200)), ty = my ?? H * (.48 + .22 * Math.sin(now / 3700));
      sx += (tx - sx) * .06; sy += (ty - sy) * .06;
      const R = 230;
      for (let y = G / 2; y < H; y += G) for (let x = G / 2; x < W; x += G) {
        const d = Math.hypot(x - sx, y - sy), k = Math.max(0, 1 - d / R);
        if (k > 0) { ctx.fillStyle = `rgba(39,39,255,${.12 + .55 * k * k})`; ctx.beginPath(); ctx.arc(x, y, 1 + 1.1 * k, 0, 6.283); ctx.fill(); }
        else { ctx.fillStyle = 'rgba(22,22,43,.09)'; ctx.fillRect(x - .75, y - .75, 1.5, 1.5); }
      }
      // selection frames
      for (let i = frames.length - 1; i >= 0; i--) {
        const f = frames[i], a = now - f.t0;
        if (a > f.life) { frames.splice(i, 1); continue; }
        const fade = a < 300 ? a / 300 : a > f.life - 700 ? (f.life - a) / 700 : 1;
        const p = ease(a / 900);
        ctx.globalAlpha = fade;
        ctx.strokeStyle = '#2727FF'; ctx.lineWidth = 1.2;
        // the frame draws itself from the top-left corner, like a drag
        const w = f.w * p, h = f.h * p;
        ctx.fillStyle = 'rgba(39,39,255,.035)'; ctx.fillRect(f.x, f.y, w, h);
        ctx.strokeRect(f.x + .5, f.y + .5, w, h);
        if (a > 900) {
          const q = ease((a - 900) / 300);
          ctx.globalAlpha = fade * q;
          ctx.fillStyle = '#fff';
          [[f.x, f.y], [f.x + f.w, f.y], [f.x, f.y + f.h], [f.x + f.w, f.y + f.h]].forEach(([hx, hy]) => { ctx.fillRect(hx - 3.5, hy - 3.5, 7, 7); ctx.strokeRect(hx - 3.5, hy - 3.5, 7, 7); });
          ctx.font = '500 11.5px "Instrument Sans", system-ui, sans-serif';
          ctx.fillStyle = '#2727FF'; ctx.fillText(f.name, f.x, f.y - 8);
          const sz = `${Math.round(f.w * 3.75)} × ${Math.round(f.h * 3.75)}`, tw = ctx.measureText(sz).width + 10;
          const bx = f.x + f.w / 2 - tw / 2, by = f.y + f.h + 8;
          ctx.fillStyle = '#2727FF'; ctx.beginPath(); ctx.roundRect ? ctx.roundRect(bx, by, tw, 17, 3) : ctx.rect(bx, by, tw, 17); ctx.fill();
          ctx.fillStyle = '#fff'; ctx.fillText(sz, bx + 5, by + 12.5);
        }
        ctx.globalAlpha = 1;
      }
      if (!reduce) {
        raf = requestAnimationFrame(draw);
      }
    };
    hero.addEventListener('pointermove', e => { const r = wv.getBoundingClientRect(); mx = e.clientX - r.left; my = e.clientY - r.top; });
    hero.addEventListener('pointerleave', () => { mx = my = null; });
    new ResizeObserver(size).observe(wv); size();
    if (!reduce) new IntersectionObserver(es => es.forEach(e => {
      if (e.isIntersecting) { if (!raf) raf = requestAnimationFrame(draw); }
      else { cancelAnimationFrame(raf); raf = 0; }
    })).observe(wv);
  }

  /* back to top: shows after one screen of scrolling */
  const tt = document.createElement('button');
  tt.type = 'button'; tt.className = 'totop'; tt.setAttribute('aria-label', 'Back to top');
  tt.innerHTML = '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 19V5M5 12l7-7 7 7"/></svg>';
  document.body.append(tt);
  const ttSet = () => tt.classList.toggle('on', scrollY > innerHeight * .9);
  addEventListener('scroll', ttSet, { passive: true }); addEventListener('resize', ttSet); ttSet();
  tt.addEventListener('click', () => { scrollTo({ top: 0 }); const h = $('.nav a'); if (h) h.focus({ preventScroll: true }); });

  const yr = $('#yr');
  if (yr) yr.textContent = Math.max(2027, new Date().getFullYear());
}

/* A hand taps the next pill, tab or row in a group until that group has been used once. */
(() => {
  const root = document.querySelector('.cs-main');
  if (!root) return;
  const groups = [...root.querySelectorAll('.seg, .a-qs, .k-ch, .n-q, .q-ch, .qs, .ls, .d-list, #heard ol, #ia ul, .xl')]
    .filter(el => !el.closest('[data-own-hand]'))
    .map(el => ({ el, used: false }));
  if (!groups.length) return;
  const hand = document.createElement('div');
  hand.className = 'cue-hand';
  hand.setAttribute('aria-hidden', 'true');
  hand.innerHTML = '<svg viewBox="0 0 24 24" stroke="#16162B" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" fill="#fff"><path d="M7 15l-1.8-1.8a2 2 0 0 0-2.8 2.8l3.6 3.7C7.5 21.1 9.2 22 12 22h2a8 8 0 0 0 8-8v-3a2 2 0 0 0-4 0v-1a2 2 0 0 0-4 0V9a2 2 0 0 0-4 0V4a2 2 0 0 0-4 0v10"/><path d="M10 9v2M14 10v1.5M18 11v1" fill="none"/></svg>';
  document.body.append(hand);
  const isOn = b => b.getAttribute('aria-pressed') === 'true' || b.getAttribute('aria-selected') === 'true';
  // the button after the selected one, if it can be seen
  const target = g => {
    const all = [...g.querySelectorAll('button')].filter(b => b.offsetParent && !b.disabled);
    if (g.querySelectorAll('button').length < 2) return;
    const k = all.findIndex(isOn), scroller = g.closest('.a-tabs, [data-hs]') || document.documentElement;
    const right = Math.min(innerWidth, scroller === document.documentElement ? innerWidth : scroller.getBoundingClientRect().right);
    const seen = b => { const r = b.getBoundingClientRect(); return r.left >= 0 && r.left + r.width * .8 <= right; };
    return all.slice(k + 1).concat(all.slice(0, Math.max(k, 0))).find(b => !isOn(b) && seen(b));
  };
  let now = null, spot = '';
  const place = () => {
    const top = innerWidth <= 960 ? 150 : 90;
    let pick = null, btn = null;
    for (const g of groups) {
      if (g.used || !g.el.offsetParent) continue;
      const r = g.el.getBoundingClientRect();
      if (r.top < top || r.top > innerHeight - 90) continue;
      btn = target(g.el);
      if (btn) { pick = g; break; }
    }
    if (pick && matchMedia('(hover:hover)').matches && btn.matches(':hover')) pick = null;
    if (!pick) { hand.classList.remove('on'); now = null; spot = ''; return; }
    const r = btn.getBoundingClientRect(), tall = r.height > 58;
    const x = Math.round(r.left + scrollX + (tall ? r.width - 34 : r.width * .74) - 11);
    const y = Math.round(r.top + scrollY + r.height - (tall ? 20 : 8));
    if (spot !== x + ',' + y) { hand.style.left = x + 'px'; hand.style.top = y + 'px'; spot = x + ',' + y; }
    if (now !== pick) {
      hand.classList.remove('on'); void hand.offsetWidth;
      hand.classList.add('on'); now = pick;
    }
  };
  groups.forEach(g => g.el.addEventListener('click', e => { if (e.isTrusted && e.target.closest('button')) { g.used = true; place(); } }));
  setInterval(() => { if (!document.hidden) place(); }, 350);
  addEventListener('resize', place);
})();

/* The line above a screen keeps the height of its longest text, so the screen under it never jumps. */
window.keepTall = (p, texts, btn) => {
  const fit = () => {
    const now = p.innerHTML, off = btn && btn.hidden;
    if (btn) btn.hidden = false;
    p.style.minHeight = '';
    let h = btn && Math.abs(btn.offsetTop - p.offsetTop) < 4 ? btn.offsetHeight : 0;
    texts.forEach(t => { p.innerHTML = t; h = Math.max(h, p.offsetHeight); });
    p.innerHTML = now; if (btn) btn.hidden = off;
    p.style.minHeight = h + 'px';
  };
  let w = innerWidth; fit();
  addEventListener('resize', () => { if (innerWidth !== w) { w = innerWidth; fit(); } });
  if (document.fonts) document.fonts.ready.then(fit);
};

/* Click-through screens: a hand taps the control to click. "each" shows it on every step, "once" until the first click. */
document.querySelectorAll('[data-guide]').forEach(root => {
  const hand = document.createElement('div'), once = root.dataset.guide === 'once', at = root.dataset.at || '.e-hot.lead';
  hand.className = 'cue-hand guide'; hand.setAttribute('aria-hidden', 'true');
  hand.innerHTML = '<svg viewBox="0 0 24 24" stroke="#16162B" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" fill="#fff"><path d="M7 15l-1.8-1.8a2 2 0 0 0-2.8 2.8l3.6 3.7C7.5 21.1 9.2 22 12 22h2a8 8 0 0 0 8-8v-3a2 2 0 0 0-4 0v-1a2 2 0 0 0-4 0V9a2 2 0 0 0-4 0V4a2 2 0 0 0-4 0v10"/><path d="M10 9v2M14 10v1.5M18 11v1" fill="none"/></svg>';
  root.append(hand);
  let used = false, spot = null;
  const place = () => {
    let b = once && used ? null : root.querySelector(at);
    const r = b && b.getBoundingClientRect(), v = b && b.closest('.a-view');
    if (r && !r.width) b = null;
    if (b && v) { const q = v.getBoundingClientRect(); if (r.top < q.top - 4 || r.bottom > q.bottom + 40) b = null; }
    if (spot !== b) { if (spot) spot.classList.remove('cue-at'); if (b) b.classList.add('cue-at'); }
    if (b) {
      const o = root.getBoundingClientRect(), tall = r.height > 44;
      hand.style.left = Math.round(r.left - o.left + r.width * (+root.dataset.x || (tall ? .62 : .6)) - 11) + 'px';
      hand.style.top = Math.round(r.top - o.top + r.height * (tall ? .66 : r.width < 26 ? 1 : .8) - 3) + 'px';
    }
    hand.classList.toggle('on', !!b); spot = b;
  };
  new MutationObserver(m => { if (m.some(x => x.target !== hand && !(x.type === 'attributes' && x.attributeName === 'class' && x.target === spot))) place(); })
    .observe(root, { subtree: true, childList: true, attributes: true, attributeFilter: ['src', 'aria-pressed', 'hidden'] });
  new ResizeObserver(place).observe(root);
  root.addEventListener('scroll', place, { capture: true, passive: true });
  root.addEventListener('load', place, true);
  root.addEventListener('click', e => {
    if (e.target.closest('button')) { used = true; place(); }
    else if (spot && e.target.tagName === 'IMG') { const b = spot; b.classList.add('look'); setTimeout(() => b.classList.remove('look'), 650); }
  });
  setTimeout(place, 0);
});
