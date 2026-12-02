'use strict';
// Prohlížeč fotek přes celou obrazovku: klepnutí na fotku u poznámky (Stroj, Nová zakázka).
// Přiblížení dvěma prsty / dvojklepnutím / kolečkem, posun prstem, listování tažením do stran
// nebo šipkami, zavření ✕, tažením dolů, klávesou Esc nebo tlačítkem Zpět v telefonu.

(function () {
  const el = document.createElement('div');
  el.className = 'fv';
  el.hidden = true;
  el.innerHTML =
    '<div class="fv-hlava"><span class="fv-pocet"></span><span class="fv-nazev"></span>' +
    '<button type="button" class="fv-x" aria-label="Zavřít">✕</button></div>' +
    '<div class="fv-plocha"><img class="fv-img" alt=""></div>' +
    '<button type="button" class="fv-sip fv-pred" aria-label="Předchozí">‹</button>' +
    '<button type="button" class="fv-sip fv-dalsi" aria-label="Další">›</button>';
  document.body.appendChild(el);

  const plocha = el.querySelector('.fv-plocha'), img = el.querySelector('.fv-img');
  const pocet = el.querySelector('.fv-pocet'), nazev = el.querySelector('.fv-nazev');
  const pred = el.querySelector('.fv-pred'), dalsi = el.querySelector('.fv-dalsi');

  let fotky = [], i = 0;
  let s = 1, x = 0, y = 0;            // přiblížení a posun obrázku
  let tahX = 0, tahY = 0;             // tažení při s = 1 (listování / zavření)
  const body = new Map();             // aktivní prsty
  let gesto = null;                   // {typ, …} probíhající gesto
  let posledniKlep = 0;
  let vHistorii = false;

  const MAX = 6;

  function omez() {
    if (s <= 1) { s = 1; x = 0; y = 0; return; }
    const r = plocha.getBoundingClientRect();
    const w = img.offsetWidth * s, h = img.offsetHeight * s;
    const mx = Math.max(0, (w - r.width) / 2), my = Math.max(0, (h - r.height) / 2);
    x = Math.min(mx, Math.max(-mx, x));
    y = Math.min(my, Math.max(-my, y));
  }

  function kresli(anim) {
    img.style.transition = anim ? 'transform .2s ease' : 'none';
    img.style.transform = `translate(${x + tahX}px, ${y + tahY}px) scale(${s})`;
    el.style.backgroundColor = tahY > 0 && s === 1 ? `rgba(0,0,0,${Math.max(0.3, 0.95 - tahY / 400)})` : '';
  }

  function nastav(n) {
    i = (n + fotky.length) % fotky.length;
    s = 1; x = 0; y = 0; tahX = 0; tahY = 0;
    img.src = fotky[i].src;
    img.alt = fotky[i].alt;
    nazev.textContent = fotky[i].alt;
    pocet.textContent = fotky.length > 1 ? `${i + 1} / ${fotky.length}` : '';
    pred.hidden = dalsi.hidden = fotky.length < 2;
    kresli(false);
  }

  function otevri(seznam, n) {
    fotky = seznam;
    el.hidden = false;
    document.documentElement.classList.add('fv-otevreno');
    nastav(n);
    if (!vHistorii) { try { history.pushState({ bonaFoto: 1 }, ''); vHistorii = true; } catch { /* nic */ } }
  }

  function zavri(zHistorie) {
    if (el.hidden) return;
    el.hidden = true;
    img.removeAttribute('src');
    document.documentElement.classList.remove('fv-otevreno');
    if (vHistorii) { vHistorii = false; if (!zHistorie) history.back(); }
  }

  // přiblížení kolem bodu (cx, cy) v souřadnicích obrazovky
  function zoomNa(novy, cx, cy) {
    novy = Math.min(MAX, Math.max(1, novy));
    const r = plocha.getBoundingClientRect();
    const px = cx - (r.left + r.width / 2), py = cy - (r.top + r.height / 2);
    x = px - (px - x) * (novy / s);
    y = py - (py - y) * (novy / s);
    s = novy;
    omez();
  }

  // klepnutí na fotku u poznámky → otevřít prohlížeč místo nové záložky
  document.addEventListener('click', (e) => {
    const a = e.target.closest('a[href^="img/"]');
    if (!a || !a.querySelector('img')) return;
    e.preventDefault();
    const skupina = a.closest('.st-foto, .zk-d, .rb') || a.parentElement;
    const odkazy = [...skupina.querySelectorAll('a[href^="img/"]')].filter((o) => o.querySelector('img'));
    otevri(odkazy.map((o) => ({ src: o.getAttribute('href'), alt: o.querySelector('img').alt })), odkazy.indexOf(a));
  });

  el.querySelector('.fv-x').addEventListener('click', () => zavri());
  pred.addEventListener('click', () => nastav(i - 1));
  dalsi.addEventListener('click', () => nastav(i + 1));
  window.addEventListener('popstate', () => { if (vHistorii) { vHistorii = false; zavri(true); } });

  document.addEventListener('keydown', (e) => {
    if (el.hidden) return;
    if (e.key === 'Escape') zavri();
    else if (e.key === 'ArrowLeft') nastav(i - 1);
    else if (e.key === 'ArrowRight') nastav(i + 1);
  });

  plocha.addEventListener('wheel', (e) => {
    e.preventDefault();
    zoomNa(s * (e.deltaY < 0 ? 1.2 : 1 / 1.2), e.clientX, e.clientY);
    kresli(false);
  }, { passive: false });

  const vzdal = () => { const [a, b] = [...body.values()]; return Math.hypot(a.x - b.x, a.y - b.y); };
  const stred = () => { const [a, b] = [...body.values()]; return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }; };

  plocha.addEventListener('pointerdown', (e) => {
    plocha.setPointerCapture(e.pointerId);
    body.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (body.size === 2) {
      const c = stred();
      gesto = { typ: 'pinch', d: vzdal(), s, cx: c.x, cy: c.y };
      tahX = tahY = 0;
    } else if (body.size === 1) {
      gesto = { typ: 'tah', zx: e.clientX, zy: e.clientY, x, y, t: Date.now(), smer: null };
    }
  });

  plocha.addEventListener('pointermove', (e) => {
    if (!body.has(e.pointerId)) return;
    body.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (!gesto) return;
    if (gesto.typ === 'pinch' && body.size === 2) {
      const c = stred();
      s = gesto.s; // přiblížení počítat od začátku gesta
      zoomNa(gesto.s * (vzdal() / gesto.d), c.x, c.y);
      x += c.x - gesto.cx; y += c.y - gesto.cy;
      gesto.cx = c.x; gesto.cy = c.y; gesto.s = s; gesto.d = vzdal();
      omez();
      kresli(false);
    } else if (gesto.typ === 'tah') {
      const dx = e.clientX - gesto.zx, dy = e.clientY - gesto.zy;
      if (s > 1) { x = gesto.x + dx; y = gesto.y + dy; omez(); }
      else {
        if (!gesto.smer && Math.hypot(dx, dy) > 10) gesto.smer = Math.abs(dx) > Math.abs(dy) ? 'x' : 'y';
        tahX = gesto.smer === 'x' && fotky.length > 1 ? dx : 0;
        tahY = gesto.smer === 'y' ? Math.max(0, dy) : 0;
      }
      kresli(false);
    }
  });

  function konec(e) {
    if (!body.has(e.pointerId)) return;
    body.delete(e.pointerId);
    if (gesto?.typ === 'pinch') {
      // po zvednutí jednoho prstu pokračovat posunem druhým
      if (body.size === 1) { const p = [...body.values()][0]; gesto = { typ: 'tah', zx: p.x, zy: p.y, x, y, t: 0, smer: 'z' }; }
      else gesto = null;
      if (s < 1.05) { s = 1; omez(); kresli(true); }
      return;
    }
    if (gesto?.typ !== 'tah' || body.size) return;
    const dx = e.clientX - gesto.zx, dy = e.clientY - gesto.zy, rychle = Date.now() - gesto.t < 300;
    const sirka = plocha.clientWidth;
    gesto = null;
    if (s === 1 && tahX && (Math.abs(tahX) > sirka / 4 || (rychle && Math.abs(tahX) > 40))) { nastav(i + (tahX < 0 ? 1 : -1)); return; }
    if (s === 1 && tahY > 120) { tahY = 0; zavri(); return; }
    tahX = tahY = 0;
    kresli(true);
    // dvojklepnutí: přiblížit na 2,5× / oddálit
    if (Math.hypot(dx, dy) < 10) {
      const ted = Date.now();
      if (ted - posledniKlep < 300) {
        posledniKlep = 0;
        if (s > 1) { s = 1; omez(); } else zoomNa(2.5, e.clientX, e.clientY);
        kresli(true);
      } else posledniKlep = ted;
    }
  }
  plocha.addEventListener('pointerup', konec);
  plocha.addEventListener('pointercancel', konec);

  window.addEventListener('resize', () => { if (!el.hidden) { omez(); kresli(false); } });
})();
