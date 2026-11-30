'use strict';
// Tolerance, Kužel, Drsnost, Trigonometrie a Kalkulačka.
// Výpočty jsou v js/vypocty.js (převzaté ze SKICA 2D CAD/CAM), tady je jen rozhraní.

(function () {
  const V = window.Vypocty;
  const $ = (id) => document.getElementById(id);
  const ev = (s) => V.safeEvalMath(String(s ?? ''));
  const val = (inp) => (inp.value.trim() === '' ? null : ev(inp.value)); // null = prázdné, NaN = chyba
  const r = (x, d = 3) => String(parseFloat(Number(x).toFixed(d)));
  const escHtml = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const load = (k, d) => { try { const v = localStorage.getItem('bona.' + k); return v === null ? d : JSON.parse(v); } catch { return d; } };
  const save = (k, v) => { try { localStorage.setItem('bona.' + k, JSON.stringify(v)); } catch { /* nedostupné */ } };

  const kopie = {}; // text pro tlačítka Kopírovat
  document.querySelectorAll('.copy').forEach((b) => b.addEventListener('click', () => {
    const t = kopie[b.dataset.copy];
    if (!t) return;
    navigator.clipboard?.writeText(t).then(() => { b.textContent = '✓ Zkopírováno'; setTimeout(() => (b.textContent = '📋 Kopírovat'), 1200); });
  }));

  function chips(el, values, active, onPick) {
    el.innerHTML = values.map((v) => `<button type="button" class="chip${String(v) === String(active) ? ' active' : ''}" data-v="${v}">${v}</button>`).join('');
    el.onclick = (e) => {
      const b = e.target.closest('.chip'); if (!b) return;
      el.querySelectorAll('.chip').forEach((x) => x.classList.toggle('active', x === b));
      onPick(b.dataset.v);
    };
  }
  const chipVal = (el) => el.querySelector('.chip.active')?.dataset.v ?? null;
  function seg(selector, attr, onPick) {
    const btns = document.querySelectorAll(selector);
    btns.forEach((b) => b.addEventListener('click', () => {
      btns.forEach((x) => x.classList.toggle('active', x === b));
      onPick(b.dataset[attr]);
    }));
    return (v) => btns.forEach((x) => x.classList.toggle('active', x.dataset[attr] === v));
  }

  /* ══════════════ TOLERANCE ══════════════ */
  (function tolerance() {
    const st = Object.assign({ custom: false, hole: true, um: false, dim: '', up: '', lo: '', cls: { hole: 'H', shaft: 'h' }, it: '7' }, load('tol', {}));
    const dimEl = $('tol-dim'), upEl = $('tol-up'), loEl = $('tol-lo'), out = $('tol-out');
    const clsEl = $('tol-class'), itEl = $('tol-it');
    dimEl.value = st.dim; upEl.value = st.up; loEl.value = st.lo;

    const kreslitTridy = () => chips(clsEl, st.hole ? V.HOLE_LETTERS : V.SHAFT_LETTERS, st.hole ? st.cls.hole : st.cls.shaft,
      (v) => { st.cls[st.hole ? 'hole' : 'shaft'] = v; calc(); });
    chips(itEl, Array.from({ length: 18 }, (_, i) => i + 1), st.it, (v) => { st.it = v; calc(); });

    const setSrc = seg('[data-tsrc]', 'tsrc', (v) => { st.custom = v === 'custom'; ukaz(); calc(); });
    // Díra | Ø rozměr | Hřídel – dvě samostatná tlačítka kolem pole (jako ve SKICE)
    const setMode = seg('[data-tmode]', 'tmode', (v) => { st.hole = v === 'hole'; kreslitTridy(); calc(); });
    function ukaz() { $('tol-iso').hidden = st.custom; $('tol-custom').hidden = !st.custom; }
    setSrc(st.custom ? 'custom' : 'iso'); setMode(st.hole ? 'hole' : 'shaft'); ukaz(); kreslitTridy();

    // Jednotka vlastních úchylek: jedno tlačítko mm ⇄ µm (výpočet jede dál v mm)
    const unitEl = $('tol-unit');
    function jednotkaUI() {
      unitEl.textContent = st.um ? 'µm' : 'mm';
      upEl.placeholder = st.um ? 'např. -255' : 'např. -0,255';
      loEl.placeholder = st.um ? 'např. -304' : 'např. -0,304';
    }
    unitEl.addEventListener('mousedown', (e) => e.preventDefault());
    unitEl.addEventListener('click', () => {
      const k = st.um ? 0.001 : 1000; // převést už zadané hodnoty, ať zůstanou stejné
      [upEl, loEl].forEach((inp) => { const x = val(inp); if (Number.isFinite(x)) inp.value = r(x * k, 6); });
      st.um = !st.um; jednotkaUI(); calc();
    });
    jednotkaUI();
    // ± před polem (číselná klávesnice iOS nemá mínus)
    document.querySelectorAll('#tol .tol-sign').forEach((b) => {
      b.addEventListener('mousedown', (e) => e.preventDefault());
      b.addEventListener('click', () => {
        const inp = b.parentNode.querySelector('input'), v = inp.value.trim();
        inp.value = v.startsWith('-') ? v.slice(1) : '-' + v.replace(/^\+/, '');
        inp.dispatchEvent(new Event('input', { bubbles: true }));
      });
    });

    // formát čísel přesně jako ve SKICE (tolerance.js)
    const sign = (v) => { const x = Math.round(v * 100) / 100; return x > 0 ? '+' + x : '' + x; };
    const mm = (v) => String(parseFloat(v.toFixed(5)));

    function calc() {
      st.dim = dimEl.value; st.up = upEl.value; st.lo = loEl.value; save('tol', st);
      kopie.tol = '';
      const dim = val(dimEl);
      if (dim === null) { out.textContent = 'Zadejte rozměr…'; return; }
      if (!(dim > 0)) { out.textContent = 'Neplatný rozměr'; return; }
      if (!st.custom && dim > 3150) { out.textContent = 'Rozměr mimo rozsah ISO 286 (0–3150 mm)'; return; }
      let res, label;
      if (st.custom) {
        let up = val(upEl), lo = val(loEl);
        if (up === null || lo === null) { out.textContent = 'Zadejte horní i dolní úchylku…'; return; }
        if (!Number.isFinite(up) || !Number.isFinite(lo)) { out.textContent = 'Neplatná úchylka'; return; }
        if (st.um) { up /= 1000; lo /= 1000; }
        if (up < lo) [up, lo] = [lo, up]; // zadáno naopak → přizpůsobit
        res = { upper: up * 1000, lower: lo * 1000, tol: Math.round((up - lo) * 1e6) / 1000 };
        const f4 = (v) => (v > 0 ? '+' : '') + r(v, 4);
        label = `Ø${dim} ${f4(up)} / ${f4(lo)}`;
      } else {
        const letter = st.hole ? st.cls.hole : st.cls.shaft;
        res = V.deviations(letter, parseInt(st.it, 10), dim);
        if (res.error) { out.textContent = res.error; return; }
        label = `Ø${dim} ${letter}${st.it}`;
      }
      const max = dim + res.upper / 1000, min = dim + res.lower / 1000;
      const kind = st.hole ? 'Díra' : 'Hřídel';
      // Rozhodující rozměr: díra = Ø min (tolerance +), hřídel = Ø max (tolerance −)
      const keyLbl = st.hole ? 'Ø min' : 'Ø max', keyVal = st.hole ? min : max;
      const zn = st.hole ? '+' : '−'; // jako SKICA
      const tolTxt = `${zn}${res.tol} µm (${zn}${mm(res.tol / 1000)} mm)`;
      kopie.tol = `${kind} ${label} │ ${sign(res.upper)} / ${sign(res.lower)} µm │ max ${mm(max)} / min ${mm(min)} mm │ ${keyLbl} ${mm(keyVal)} mm ${tolTxt}`;
      // stejné HTML jako ve SKICE
      out.innerHTML =
        `<div class="tol-r-head"><span class="tol-r-kind ${st.hole ? 'hole' : 'shaft'}">${kind}</span> <strong>${label}</strong></div>` +
        '<div class="tol-r-cols">' +
          `<div class="tol-r-col"><div><span>Horní</span><b>${sign(res.upper)} µm</b></div><div><span>Dolní</span><b>${sign(res.lower)} µm</b></div></div>` +
          `<div class="tol-r-col"><div${st.hole ? '' : ' class="key"'}><span>Ø max</span><b>${mm(max)} mm</b></div>` +
          `<div${st.hole ? ' class="key"' : ''}><span>Ø min</span><b>${mm(min)} mm</b></div></div>` +
        '</div>' +
        // rozhodující rozměr pro obrábění: velký, bíle na černém, tolerance jen v mm
        `<div class="tol-r-tol"><span>${keyLbl}</span><div class="tol-r-big"><b>Ø${mm(keyVal)} mm</b> <b>(${zn}${mm(res.tol / 1000)} mm)</b></div></div>` +
        (res.note ? `<div class="tol-r-note">${res.note}</div>` : '');
    }
    [dimEl, upEl, loEl].forEach((e) => e.addEventListener('input', calc));
    calc();

    // ISO 2768-1 volné míry [maxDim, f, m, c, v]
    const free = [[3, 0.05, 0.1, 0.2, null], [6, 0.05, 0.1, 0.3, 0.5], [30, 0.1, 0.2, 0.5, 1.0], [120, 0.15, 0.3, 0.8, 1.5],
      [400, 0.2, 0.5, 1.2, 2.5], [1000, 0.3, 0.8, 2.0, 4.0], [2000, 0.5, 1.2, 3.0, 6.0], [4000, null, 2.0, 4.0, 8.0]];
    let prev = 0.5;
    $('tol-free').innerHTML = '<table class="tbl"><thead><tr><th>Rozměr (mm)</th><th>f</th><th class="tol-m tol-m-top">m</th><th>c</th><th>v</th></tr></thead><tbody>' +
      free.map((row) => { const t = `<tr><td>${prev} – ${row[0]}</td>` + row.slice(1).map((x, i) => `<td${i === 1 ? ` class="tol-m${row === free[free.length - 1] ? ' tol-m-bot' : ''}"` : ''}>${x === null ? '—' : '±' + x}</td>`).join('') + '</tr>'; prev = row[0]; return t; }).join('') +
      '</tbody></table>';

    // ISO 2768-2 [rozsah, H, K, L]
    const geo = [
      ['Přímost a rovinnost – délka (mm)', [['do 10', 0.02, 0.05, 0.1], ['10 – 30', 0.05, 0.1, 0.2], ['30 – 100', 0.1, 0.2, 0.4], ['100 – 300', 0.2, 0.4, 0.8], ['300 – 1000', 0.3, 0.6, 1.2], ['1000 – 3000', 0.4, 0.8, 1.6]]],
      ['Kolmost – kratší strana úhlu (mm)', [['do 100', 0.2, 0.4, 0.6], ['100 – 300', 0.3, 0.6, 1.0], ['300 – 1000', 0.4, 0.8, 1.5], ['1000 – 3000', 0.5, 1.0, 2.0]]],
      ['Souměrnost – délka (mm)', [['do 100', 0.5, 0.6, 0.6], ['100 – 300', 0.5, 0.6, 1.0], ['300 – 1000', 0.5, 0.8, 1.5], ['1000 – 3000', 0.5, 1.0, 2.0]]],
      ['Kruhové házení (radiální, axiální)', [['všechny rozměry', 0.1, 0.2, 0.5]]],
    ];
    $('tol-geo').innerHTML = geo.map(([t, rows]) => `<p class="lbl">${t}</p><table class="tbl"><thead><tr><th>Rozsah</th><th>H</th><th>K</th><th>L</th></tr></thead><tbody>` +
      rows.map((x) => `<tr>${x.map((c) => `<td>${c}</td>`).join('')}</tr>`).join('') + '</tbody></table>').join('') +
      '<p class="hint">Hodnoty = šířka tolerančního pásma (mm). Rovnoběžnost: větší z tolerance rozměru a rovinnosti/přímosti. ' +
      'Kruhovitost: tolerance průměru, nejvýše však kruhové házení. Souosost: bez vlastní hodnoty, nejvýše kruhové házení.</p>';
    // Geometrické tolerance – značky ISO 1101 (převzato ze SKICA)
    $('tol-gdt').outerHTML = V.gdtSectionHTML().replace('<details class="tol-free">', '<details class="tol-free" id="tol-gdt">');
  })();

  /* ══════════════ DRSNOST ══════════════ */
  (function drsnost() {
    const mats = [['Ocel 11 523 (S355)', 1.0], ['Ocel 12 050 (C45)', 1.0], ['Ocel 14 220 (16MnCr5)', 0.95], ['Ocel 15 142 (42CrMo4)', 0.9],
      ['Nerez 17 240 (X5CrNi)', 1.6], ['Nerez 17 346 (X2CrNiMo)', 1.7], ['Litina 42 2420 (GG25)', 1.1], ['Hliník (AlCu4Mg)', 0.9],
      ['Hliník (slitiny Si)', 1.4], ['Mosaz (CuZn39Pb3)', 0.85], ['Měď (Cu-ETP)', 1.3], ['Bronz (CuSn8)', 1.0]];
    const tools = [['SK (karbid)', 1.0], ['HSS', 1.3], ['Keramika', 0.85], ['CBN', 0.75], ['PCD (diamant)', 0.7]];
    const classes = [['N1', 0.025], ['N2', 0.05], ['N3', 0.1], ['N4', 0.2], ['N5', 0.4], ['N6', 0.8], ['N7', 1.6], ['N8', 3.2], ['N9', 6.3], ['N10', 12.5], ['N11', 25], ['N12', 50]];
    const kVc = (vc) => (vc <= 0 ? 1 : vc < 30 ? 1.6 : vc < 80 ? 1.2 : vc < 150 ? 1.0 : vc < 300 ? 0.95 : 0.9);
    const cls = (ra) => (classes.find(([, v]) => ra <= v) || ['>N12'])[0];

    $('dr-mat').innerHTML = mats.map(([n], i) => `<option value="${i}">${n}</option>`).join('');
    $('dr-tool').innerHTML = tools.map(([n], i) => `<option value="${i}">${n}</option>`).join('');
    $('dr-classes').innerHTML = classes.map(([c, v]) => `<div data-c="${c}"><b>${c}</b><span>${v}</span></div>`).join('');
    const reEl = $('dr-re'), re2El = $('dr-re2'), raEl = $('dr-ra');
    chips($('dr-radii'), [0.4, 0.8, 1.2, 1.6, 2.4, 3.2], reEl.value, (v) => { reEl.value = v; calc(); });
    chips($('dr-radii2'), [0.4, 0.8, 1.2, 1.6, 2.4, 3.2], re2El.value, (v) => { re2El.value = v; calc(); });
    chips($('dr-ra-presets'), [0.8, 1.6, 3.2, 6.3, 12.5], null, (v) => { raEl.value = v; calc(); });

    function calc() {
      const f = val($('dr-f')), vc = val($('dr-vc')), re = val(reEl), re2 = val(re2El), raT = val(raEl);
      const k = mats[$('dr-mat').value][1] * tools[$('dr-tool').value][1] * (vc > 0 ? kVc(vc) : 1);
      $('dr-k').textContent = `Korekce Σk = ${k.toFixed(2)} – bere se z materiálu, nástroje a Vc v bloku „Jaká bude drsnost“.`;
      $('dr-classes').querySelectorAll('div').forEach((d) => d.classList.remove('active'));
      if (f > 0 && re > 0) {
        const rz = (f * f) / (8 * re) * 1000, ra = rz / 4;
        const c = cls(ra * k);
        $('dr-out').innerHTML = `<div class="table-wrap"><table class="tbl"><thead><tr><th></th><th>Ra µm</th><th>Rz µm</th><th>Třída</th></tr></thead><tbody>` +
          `<tr><td>Teoretická</td><td>${ra.toFixed(3)}</td><td>${rz.toFixed(3)}</td><td>${cls(ra)}</td></tr>` +
          `<tr><td><b>Praktická</b></td><td><b>${(ra * k).toFixed(3)}</b></td><td><b>${(rz * k).toFixed(3)}</b></td><td><b>${c}</b></td></tr></tbody></table></div>` +
          `<p class="hint">Rz = f² / (8·rε) · 1000, Ra ≈ Rz / 4</p>`;
        $('dr-classes').querySelector(`[data-c="${c}"]`)?.classList.add('active');
      } else $('dr-out').textContent = 'Zadej posuv a rádius špičky.';
      $('dr-rev').innerHTML = raT > 0 && re2 > 0
        ? `Max. posuv pro Ra ${raT} µm při rε ${re2} mm: <b>f = ${Math.sqrt(raT * 32 * re2 / (1000 * k)).toFixed(3)} mm/ot</b>`
        : 'Zadej rádius špičky a cílovou Ra.';
    }
    // označení tlačítka rádiusu / Ra podle napsané hodnoty
    const zvyrazni = (cont, v) => $(cont).querySelectorAll('.chip').forEach((c) => c.classList.toggle('active', Number(c.dataset.v) === Number(String(v).replace(',', '.'))));
    reEl.addEventListener('input', () => zvyrazni('dr-radii', reEl.value));
    re2El.addEventListener('input', () => zvyrazni('dr-radii2', re2El.value));
    raEl.addEventListener('input', () => zvyrazni('dr-ra-presets', raEl.value));
    ['dr-f', 'dr-vc', 'dr-re', 'dr-re2', 'dr-ra'].forEach((id) => $(id).addEventListener('input', calc));
    ['dr-mat', 'dr-tool'].forEach((id) => $(id).addEventListener('change', calc));
    calc();

    // Převod Ra ↔ Rz (orientační poměr, výchozí 4 jako ve výpočtu výše)
    const raE = $('rr-ra'), rzE = $('rr-rz'), rrOut = $('rr-out');
    let kk = Number(load('drRatio', 4)) || 4, posledni = 'ra';
    function prevod() {
      const zdroj = posledni === 'ra' ? raE : rzE, cil = posledni === 'ra' ? rzE : raE;
      const x = val(zdroj);
      cil.classList.toggle('computed', x !== null);
      if (x === null) { cil.value = ''; rrOut.textContent = 'Zadej Ra nebo Rz…'; return; }
      if (!(x > 0)) { cil.value = ''; rrOut.textContent = 'Neplatná hodnota'; return; }
      zdroj.classList.remove('computed');
      const ra = posledni === 'ra' ? x : x / kk, rz = posledni === 'ra' ? x * kk : x;
      cil.value = r(posledni === 'ra' ? rz : ra, 3);
      rrOut.innerHTML = `Ra <b>${r(ra, 3)}</b> µm &nbsp;↔&nbsp; Rz <b>${r(rz, 3)}</b> µm<br><small>Třída drsnosti ${cls(ra)} (podle Ra) · poměr ${kk}</small>`;
    }
    raE.addEventListener('input', () => { posledni = 'ra'; prevod(); });
    rzE.addEventListener('input', () => { posledni = 'rz'; prevod(); });
    chips($('rr-k'), [4, 5, 6, 7], kk, (v) => { kk = Number(v); save('drRatio', kk); prevod(); });
  })();

  /* ══════════════ TRIGONOMETRIE ══════════════ */
  (function trig() {
    let mode = 'right';
    const inp = {}; document.querySelectorAll('[data-tk]').forEach((e) => (inp[e.dataset.tk] = e));
    const keys = ['a', 'b', 'c', 'alpha', 'beta', 'gamma'];
    const out = $('trig-out');
    const LBL = { a: 'a', b: 'b', c: 'c', alpha: 'α', beta: 'β', gamma: 'γ' };

    function nastav() {
      const right = mode === 'right';
      inp.gamma.disabled = right;
      inp.gamma.value = right ? '90' : '';
      inp.gamma.classList.remove('computed');
      $('tri-right-mark').style.display = right ? '' : 'none';
      $('tri-gamma').textContent = right ? '90°' : 'γ';
      $('trig-help').textContent = right ? 'Pravoúhlý: zadej 2 hodnoty (aspoň jednu stranu). c = přepona.' : 'Obecný: zadej 3 hodnoty (aspoň jednu stranu). Úhel α leží proti straně a.';
      calc();
    }
    seg('[data-trig]', 'trig', (v) => { mode = v; nastav(); });

    function calc() {
      const k = {};
      for (const key of keys) {
        const e = inp[key];
        if (mode === 'right' && key === 'gamma') continue;
        if (e.classList.contains('computed')) { e.value = ''; e.classList.remove('computed'); }
        const x = val(e);
        if (Number.isNaN(x)) { out.textContent = 'Neplatný výraz v poli ' + LBL[key]; return; }
        k[key] = x;
      }
      const n = Object.values(k).filter((x) => x !== null).length;
      const need = mode === 'right' ? 2 : 3;
      if (n < need) { out.textContent = `Zadej ${need} hodnoty.`; return; }
      let sol, extra = '';
      if (mode === 'right') {
        const res = V.solveRightTriangle(k);
        if (!res.ok) { out.textContent = res.error; return; }
        sol = res;
        const area = res.a * res.b / 2;
        extra = `Plocha = ${r(area)} mm² · obvod = ${r(res.a + res.b + res.c)} mm · výška na c = ${r(res.a * res.b / res.c)} mm`;
      } else {
        const res = V.solveTriangle(k);
        if (!res.ok) { out.textContent = res.error; return; }
        sol = res.solutions[0];
        extra = `Plocha = ${r(sol.area)} mm² · obvod = ${r(sol.perimeter)} mm<br>Výšky: ha ${r(sol.ha)} · hb ${r(sol.hb)} · hc ${r(sol.hc)} mm · R opsané ${r(sol.circumR)} mm`;
        if (res.solutions.length > 1) {
          const s2 = res.solutions[1];
          extra += `<div class="warn">Existují 2 řešení. Druhé: a ${r(s2.a)}, b ${r(s2.b)}, c ${r(s2.c)}, α ${r(s2.alpha, 4)}°, β ${r(s2.beta, 4)}°, γ ${r(s2.gamma, 4)}°</div>`;
        }
      }
      for (const key of keys) {
        if (mode === 'right' && key === 'gamma') continue;
        if (k[key] === null) { inp[key].value = r(sol[key], 4); inp[key].classList.add('computed'); }
      }
      out.innerHTML = '✓ Vypočteno<br><span class="hint">' + extra + '</span>';
    }
    let t;
    keys.forEach((key) => inp[key].addEventListener('input', () => { inp[key].classList.remove('computed'); clearTimeout(t); t = setTimeout(calc, 350); }));
    $('trig-clear').addEventListener('click', () => { keys.forEach((key) => { if (!(mode === 'right' && key === 'gamma')) { inp[key].value = ''; inp[key].classList.remove('computed'); } }); out.textContent = ''; });
    nastav();
  })();

  /* ══════════════ KALKULAČKA ══════════════ */
  (function kalkulacka() {
    const inEl = $('calc-in'), resEl = $('calc-res'), histEl = $('calc-hist');
    let hist = load('calcHist', []);
    let ans = hist.length ? hist[hist.length - 1].v : 0;
    // Úprava výrazu před výpočtem: doplní chybějící × (2pi, 3(2), (1)(2), 2sqrt(9)) a neuzavřené závorky
    const FN = 'asin|acos|atan|sinr|cosr|tanr|sin|cos|tan|sqrt|abs|log|ln|round|floor|ceil|pi';
    const reKrat1 = new RegExp('(\\d|\\)|pi|%)(?=\\(|' + FN + ')', 'gi'); // číslo / ) / pi / %  před ( nebo funkcí
    const reKrat2 = /(\)|pi)(?=[\d.])/gi;                                    // ) / pi  před číslem
    // Procenta jako na běžné kalkulačce: A + B% = A·(1 + B/100), A − B% = A·(1 − B/100).
    // A je vše před znaménkem až k otevřené závorce. Po × ÷ ^ ( zůstává B% = B/100.
    function procenta(x) {
      const re = /([+-])(\d+(?:\.\d*)?|\.\d+|\([^()]*\))%/g;              // i 200+(10)%
      let m;
      while ((m = re.exec(x))) {
        const i = m.index;
        if (i === 0 || !/[\d.)%i]/.test(x[i - 1])) continue;               // unární minus (5×-10%)
        let hl = 0, start = 0;
        for (let j = i - 1; j >= 0; j--) {
          if (x[j] === ')') hl++;
          else if (x[j] === '(') { if (hl === 0) { start = j + 1; break; } hl--; }
        }
        const vlevo = x.slice(start, i);
        const nove = `(${vlevo})*(1${m[1]}${m[2]}/100)`;
        x = x.slice(0, start) + nove + x.slice(i + m[0].length);
        re.lastIndex = start + nove.length;
      }
      return x;
    }
    function prep(v) {
      let x = String(v).replace(/ans/gi, '(' + ans + ')').replace(/−/g, '-').replace(/×/g, '*').replace(/÷/g, '/').replace(/\s+/g, '');
      x = x.replace(/(\d+(?:\.\d*)?)e([+-]?\d+)/gi, '($1*10^($2))'); // velké výsledky typu 1e+22
      x = x.replace(reKrat1, '$1*').replace(reKrat2, '$1*');
      x = procenta(x);                                                      // 200+10% = 220, 200−10% = 180
      x = x.replace(/(\d+(?:\.\d*)?|\.\d+)%/g, '($1/100)').replace(/%/g, '/100'); // 50% = 0,5; 200÷10% = 2000
      const chybi = (x.match(/\(/g) || []).length - (x.match(/\)/g) || []).length;
      if (chybi > 0) x += ')'.repeat(chybi);
      return x;
    }
    // 15 platných číslic: schová chyby typu 0,1+0,2 = 0,30000000000000004, ale malá čísla (1e-11) nezaokrouhlí na 0
    const zaokr = (v) => Number(v.toPrecision(15)) || 0;
    const deleniNulou = (v) => /\/0+(?:\.0*)?(?![\d.])/.test(prep(v));
    // Rozložení jako běžná kalkulačka; f(x) rozbalí řadu vědeckých funkcí
    const keys = [
      ['sin(', 'cos(', 'tan(', 'sqrt('],
      ['C', '⌫', 'f(x)', '÷'],
      ['(', ')', '^', 'pi'],
      ['7', '8', '9', '×'], ['4', '5', '6', '−'], ['1', '2', '3', '+'],
      ['.', '0', '%', '='],
    ];
    const tridy = (k) => (/^[0-9.]$/.test(k) ? ' num' : '') + (k === '=' ? ' eq' : '') + (k === 'C' || k === '⌫' ? ' clr' : '') + (k === 'f(x)' ? ' sci-btn' : '');
    $('calc-keys').innerHTML = keys.map((row, i) => `<div class="calc-row${i === 0 ? ' sci-row' : ''}">${row.map((k) => `<button type="button" class="ck${tridy(k)}" data-k="${k}">${k}</button>`).join('')}</div>`).join('');
    // vědecká řada: zapamatuje se, jestli byla otevřená
    let sci = load('calcSci', false);
    const ukazSci = () => { $('calc-keys').querySelector('.sci-row').hidden = !sci; $('calc-keys').querySelector('.sci-btn').classList.toggle('on', sci); };
    ukazSci();

    // 📋 Kopírovat výsledek (jako ve SKICA) – výsledek výrazu, jinak obsah displeje
    const kop = document.createElement('button');
    kop.type = 'button'; kop.className = 'secondary calc-kop'; kop.textContent = '📋'; kop.title = 'Kopírovat výsledek';
    resEl.before(kop);
    kop.addEventListener('click', () => {
      const s = inEl.value.trim();
      const v = s ? ev(prep(s)) : NaN;
      const t = Number.isFinite(v) ? String(zaokr(v)) : s;
      if (!t || !navigator.clipboard) return;
      navigator.clipboard.writeText(t).then(() => { kop.textContent = '✓'; setTimeout(() => (kop.textContent = '📋'), 1200); });
    });

    function kresliHist() {
      // historie pod klávesnicí, nejnovější nahoře – klávesy se neposouvají
      histEl.innerHTML = hist.slice(-20).reverse().map((h) => `<div class="h" data-v="${h.v}"><span>${escHtml(h.e)}</span> = <b>${h.v}</b></div>`).join('');
      histEl.scrollTop = 0;
      $('calc-hist-wrap').hidden = !hist.length;
    }
    function nahled() {
      const s = inEl.value.trim();
      if (!s) { resEl.innerHTML = '&nbsp;'; return; }
      const v = ev(prep(s));
      resEl.textContent = Number.isFinite(v) ? '= ' + zaokr(v) : ' ';
    }
    function rovnase() {
      const s = inEl.value.trim(); if (!s) return;
      const v = ev(prep(s));
      if (!Number.isFinite(v)) { resEl.textContent = deleniNulou(s) ? 'Dělení nulou' : 'Chyba ve výrazu'; return; }
      const x = zaokr(v);
      hist.push({ e: s, v: x }); hist = hist.slice(-50); save('calcHist', hist);
      ans = x; inEl.value = String(x); resEl.innerHTML = '&nbsp;'; kresliHist();
      hotovo = true;
    }
    // Po „=“: číslo / funkce začne nový příklad, znaménko pokračuje s výsledkem (jako běžná kalkulačka)
    let hotovo = false;
    const POKRACUJE = new Set(['+', '−', '×', '÷', '^', ')', '%']);
    function novyPoVysledku(k) { if (hotovo && !POKRACUJE.has(k)) inEl.value = ''; hotovo = false; }
    // Znaménko hned po znaménku nahradí to předchozí (5 × × 2 dřív dalo 5² = 25).
    // Výjimka: minus po × ÷ ^ ( = záporné číslo (5×-2).
    function vlozZnamenko(k) {
      const t = k === '−' ? '-' : k, v = inEl.value;
      const konec = inEl.selectionEnd ?? v.length;
      let a = inEl.selectionStart ?? v.length;
      if (t === '-') { if (a > 0 && /[+-]/.test(v[a - 1])) a--; }
      else {
        while (a > 0 && /[+\-×÷^*/]/.test(v[a - 1])) a--;
        if (a === 0 || v[a - 1] === '(') return; // × ÷ + ^ na začátku nebo po „(“ nedává smysl
      }
      inEl.setSelectionRange(a, konec);
      vloz(t);
    }
    // ⌫ maže znak před kurzorem (nebo označený text), ne vždy poslední znak
    function smazZnak() {
      const v = inEl.value;
      let a = inEl.selectionStart ?? v.length;
      const b = inEl.selectionEnd ?? a;
      if (a === b) { if (a === 0) return; a--; }
      inEl.value = v.slice(0, a) + v.slice(b);
      inEl.setSelectionRange(a, a);
    }
    function vloz(t) {
      const a = inEl.selectionStart ?? inEl.value.length, b = inEl.selectionEnd ?? a;
      inEl.value = inEl.value.slice(0, a) + t + inEl.value.slice(b);
      inEl.setSelectionRange(a + t.length, a + t.length); nahled();
    }
    $('calc-keys').addEventListener('click', (e) => {
      const b = e.target.closest('.ck'); if (!b) return;
      const k = b.dataset.k;
      if (k === '=') rovnase();
      else if (k === 'C') { inEl.value = ''; hotovo = false; nahled(); }
      else if (k === '⌫') { smazZnak(); hotovo = false; nahled(); }
      else if (k === 'f(x)') { sci = !sci; save('calcSci', sci); ukazSci(); }
      else if (['+', '−', '×', '÷', '^'].includes(k)) { novyPoVysledku(k); vlozZnamenko(k); }
      else { novyPoVysledku(k); vloz(k); }
    });
    inEl.addEventListener('input', () => { hotovo = false; nahled(); });
    inEl.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); rovnase(); } });
    histEl.addEventListener('click', (e) => { const h = e.target.closest('.h'); if (h) { novyPoVysledku(''); vloz(h.dataset.v); } });
    $('calc-hist-x').addEventListener('click', () => { hist = []; save('calcHist', hist); kresliHist(); });
    kresliHist();
  })();
})();
