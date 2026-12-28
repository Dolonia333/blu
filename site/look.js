// "Head to toe" and "Setting the scene": two pages that let you take her pictures apart.
// The looks and scenes themselves are LOOKS and SCENES, from source/looks.json and source/scenes.json.
{
  const $ = i => document.getElementById(i),
    phone = matchMedia('not all and (min-width:900px) and (min-aspect-ratio:11/10)');
  const near = (el, box) => box.scrollTo({ left: el.offsetLeft - (box.clientWidth - el.clientWidth) / 2, behavior: 'smooth' });

  // Head to toe
  const st = $('lk-stage'),
    im = $('lk-img'),
    dots = $('lk-dots'),
    list = $('lk-list'),
    pk = $('lk-picks');
  let L = LOOKS[0],
    at = -1;
  const fit = () => {
    const iw = im.naturalWidth,
      ih = im.naturalHeight,
      w = st.clientWidth,
      h = st.clientHeight;
    if (!iw || !w) return;
    const cover = Math.max(w / iw, h / ih),
      d = L.d[at],
      z = d && d[4] > 1 ? d[4] : 0,
      s = z ? cover * z : phone.matches ? Math.min(w / iw, h / ih) : cover;
    const put = (n, v, c) => (n * s <= v + 1 ? (v - n * s) / 2 : Math.min(0, Math.max(v - n * s, v * 0.48 - c * n * s))),
      x = put(iw, w, d ? d[2] : 0.5),
      y = put(ih, h, d ? d[3] : 0.5);
    im.style.transform = `translate(${x}px,${y}px) scale(${s})`;
    dots.hidden = !!z;
    $('lk-all').hidden = !z;
    if (!z)
      [...dots.children].forEach((b, i) => {
        b.style.left = x + L.d[i][2] * iw * s + 'px';
        b.style.top = y + L.d[i][3] * ih * s + 'px';
      });
  };
  const pick = i => {
    at = i;
    [...list.children].forEach((li, j) => {
      const b = li.firstChild;
      b.setAttribute('aria-expanded', j === i);
      li.classList.toggle('on', j === i);
    });
    const d = L.d[i];
    $('lk-say').innerHTML = d
      ? `<b>${d[0]}</b>${d[1]}`
      : `<b>${L.n}</b>${L.d.length} things to notice. Tap the picture to start at the top.`;
    if (d && phone.matches) near(list.children[i], list);
    fit();
  };
  const look = k => {
    L = LOOKS.find(l => l.k === k);
    at = -1;
    st.style.background = L.bg;
    im.style.transition = 'none';
    im.style.opacity = 0;
    const src = asset(`img/${k}.jpg`);
    im.onload = () => {
      pick(-1);
      im.offsetWidth;
      im.style.transition = '';
      im.style.opacity = 1;
    };
    im.src = src;
    im.alt = `${L.n}: ${L.d.map(d => d[0].toLowerCase()).join(', ')}`;
    $('lk-name').textContent = L.n;
    list.innerHTML = L.d.map((d, i) => `<li><button data-i="${i}" aria-expanded="false">${d[0]}</button><p>${d[1]}</p></li>`).join('');
    dots.innerHTML = L.d.map((d, i) => (d[4] > 1 ? `<button data-i="${i}" aria-label="${d[0]}"></button>` : '<i></i>')).join('');
    pk.querySelectorAll('button').forEach(b => {
      const on = b.dataset.k === k;
      b.setAttribute('aria-pressed', on);
      if (on) near(b, pk);
    });
  };
  pk.innerHTML = LOOKS.map(
    l => `<button data-k="${l.k}" aria-label="${l.n}"><img loading="lazy" src="${asset(`th/${l.k}.jpg`)}" alt=""></button>`
  ).join('');
  pk.onclick = e => {
    const b = e.target.closest('button');
    if (b) look(b.dataset.k);
  };
  list.onclick = dots.onclick = e => {
    const b = e.target.closest('button');
    if (b) {
      e.stopPropagation();
      pick(+b.dataset.i === at ? -1 : +b.dataset.i);
    }
  };
  st.onclick = () => pick(at + 1 >= L.d.length ? -1 : at + 1);
  $('lk-all').onclick = e => {
    e.stopPropagation();
    pick(-1);
  };
  $('lk-next').onclick = () => pick(at + 1 >= L.d.length ? -1 : at + 1);
  new ResizeObserver(fit).observe(st);
  look('court');

  // Setting the scene
  const ss = $('sc-stage'),
    sp = $('sc-picks');
  let S;
  const mode = m => {
    ss.dataset.m = m;
    $('sc-mode')
      .querySelectorAll('button')
      .forEach(b => b.setAttribute('aria-pressed', b.dataset.m === m));
  };
  const scene = k => {
    S = SCENES.find(s => s.k === k);
    const p = (phone.matches && S.phone) || S.pos || '50% 50%';
    $('sc-base').src = asset(`img/${k}.jpg`);
    $('sc-fig').src = asset(`img/fig-${k}.webp`);
    for (const i of [$('sc-base'), $('sc-fig')]) i.style.objectPosition = p;
    $('sc-base').alt = `${S.n}: ${S.t}`;
    $('sc-name').textContent = S.n;
    $('sc-text').textContent = S.t;
    for (const w of ['look', 'set']) $('pal-' + w).innerHTML = S[w].map(c => `<i style="background:${c}"></i>`).join('');
    sp.querySelectorAll('button').forEach(b => {
      const on = b.dataset.k === k;
      b.setAttribute('aria-pressed', on);
      if (on) near(b, sp);
    });
  };
  sp.innerHTML = SCENES.map(
    l => `<button data-k="${l.k}" aria-label="${l.n}"><img loading="lazy" src="${asset(`th/${l.k}.jpg`)}" alt=""></button>`
  ).join('');
  sp.onclick = e => {
    const b = e.target.closest('button');
    if (b) {
      scene(b.dataset.k);
      if (ss.dataset.m === 'all') mode('set');
    }
  };
  $('sc-mode').onclick = e => {
    const m = e.target.dataset.m;
    if (m) mode(m);
  };
  ss.onclick = () => mode({ all: 'set', set: 'look', look: 'all' }[ss.dataset.m]);
  scene('flowers');
  mode('all');
}
