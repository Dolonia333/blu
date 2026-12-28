// "Head to toe" and "Setting the scene": two pages that let you take her pictures apart.
// Every detail is [name, what to notice, x, y, zoom]; x and y are fractions of the photo.
const LOOKS = [
  { k: 'court', n: 'The queen and her king', bg: '#2b2c2f', d: [
    ['The halo', 'Heart-topped pins, fanned out behind her hair like light behind a saint.', .427, .105, 2.5],
    ['The ruff', 'A royal collar, folded out of playing cards.', .427, .285, 3],
    ['The corset', 'Black, boned and dotted with studs, over a blouse with sleeves full enough for a court.', .42, .385, 2.8],
    ['The belts', 'Woven gold, then a string of coins. One was never going to be enough.', .40, .48, 3],
    ['The shawl', 'Beaded paisley, tied at the hip and left to fall as a skirt, fringe and all.', .42, .64, 2],
    ['The staff', 'Tinsel up the pole, a hand of cards at the top, and a red heart over the lot.', .22, .32, 2.6],
    ['His crown', 'Snipped from the same deck.', .71, .06, 3],
    ['His jacket', 'Cards laid like armor plates, right down to the cuffs.', .68, .31, 2.3],
    ['The pose', 'She plants the staff and lifts her chin. He keeps one hand on the sword.', .5, .5, 1]] },
  { k: 'zips', n: 'Nothing matches, all of it agrees', bg: '#f4f8f8', d: [
    ['The earrings', 'Yellow, to match the bikini top.', .517, .133, 3.2],
    ['The sleeves', 'Zippers, row after row of them, sewn side by side.', .27, .16, 2.2],
    ['The knit', 'A striped sweater cropped to the ribs. The zippers grow out of its shoulders.', .44, .205, 2.5],
    ['The skirts', 'Two pleated minis, khaki over blush, with the hems left raw.', .46, .43, 2.2],
    ['One leg', 'Sheer stripe to the knee, then a sock in sand and gold.', .42, .66, 2.3],
    ['The other leg', 'A thigh-high in teal and yellow.', .547, .63, 2.3],
    ['The skates', 'Leopard high-tops on orange wheels.', .515, .885, 2.7],
    ['The pose', 'Arms up to frame the face, hips pushed off center.', .5, .5, 1]] },
  { k: 'blu', n: 'Measured', bg: '#a53a2c', d: [
    ['The hat', 'Black fur, pulled low.', .48, .08, 2.2],
    ['The gold', 'Fine chains, and nothing louder.', .477, .25, 3.2],
    ['The corset', 'Measuring tapes, laid side by side and closed with hooks. You can still read the numbers.', .50, .375, 2.2],
    ['The hem', 'The ends are looped and left loose, as if it had only just come off the table.', .36, .455, 3.2],
    ['The tails', 'Longer tapes run from the waist to the floor, and then keep going.', .63, .74, 2.3],
    ['The tights', 'Blue fishnet, scattered with crystals.', .47, .70, 2.5],
    ['The pose', 'Hands behind her back, no shoes. Nothing gets in the way of the corset.', .5, .5, 1]] },
  { k: 'flowers', n: 'The garden', bg: '#12536f', d: [
    ['The hair', 'Brushed out until it is as wide as the pose.', .58, .17, 2],
    ['The dress', 'Soft jersey the color of sand, pulled in and tied.', .53, .31, 2.4],
    ['The corset', 'Tapestry, with moss growing out of it.', .515, .385, 3],
    ['The flowers', 'Petals made of yarn, in orange, teal and pink.', .59, .50, 2.6],
    ['The cuffs', 'Green netting, frilled at the wrist.', .87, .435, 2.8],
    ['The shoes', 'Velvet platforms, tied up the ankle with cord.', .60, .69, 2.7],
    ['The pose', 'One elbow up, one foot out behind her, balanced like a branch.', .5, .5, 1]] },
  { k: 'coat', n: 'Set down like a doll', bg: '#eceae9', d: [
    ['The hat', 'Fur, about the size of a storm cloud.', .515, .085, 2.5],
    ['The scarf', 'Narrow, printed, and long enough to pass the pockets.', .555, .40, 2.1],
    ['The sleeves', 'Cut like balloons and caught at the wrist.', .36, .49, 2.2],
    ['The skirts', 'Check over navy pleats over silver, each layer a little longer than the one above.', .545, .67, 2.2],
    ['The tights', 'Red. The one loud color in the picture.', .41, .84, 2.6],
    ['The shoes', 'Burgundy slingbacks.', .42, .945, 3],
    ['The pose', 'Shoulders down, arms heavy, toes turned in. She stands as if somebody put her there.', .5, .5, 1]] },
  { k: 'patch', n: 'Half a blazer', bg: '#bf8f2b', d: [
    ['The hat', 'Soft, black, tipped to the back.', .525, .10, 2.6],
    ['The shirt', 'Black lace, with turquoise down the front.', .42, .29, 2.6],
    ['The blazer', 'Red check, and only half of it.', .53, .32, 2.1],
    ['The bows', 'Where the back should be, black satin bows.', .635, .27, 2.8],
    ['The patchwork', 'Gingham, madras and plaid, pieced into one baggy shape.', .47, .57, 2.1],
    ['The boots', 'Flat green lace-ups, with the laces left to trail.', .42, .855, 2.4],
    ['The pose', 'A hand in the pocket, weight back, eyes on you.', .5, .5, 1]] },
  { k: 'rabbit', n: 'The rabbit', bg: '#6f2a1a', d: [
    ['The ears', 'One folds over the head, one falls past the shoulder.', .47, .19, 2.1],
    ['The charm', 'A bead hangs from the tip of the ear, worn like an earring.', .765, .35, 3.4],
    ['The mask', 'Green knit, open for the eyes and nothing else.', .585, .235, 3],
    ['The collar', 'Frills of knitting in moss and old gold.', .55, .335, 2.5],
    ['The bows', 'Satin ribbon tied through the cloth: the pocket, the lapel, the cuffs.', .40, .47, 2.6],
    ['The jacket', 'A windowpane suit jacket, the one straight face in the room.', .56, .62, 1.9],
    ['The pose', 'One wrist held across the waist, one eye on the door.', .5, .5, 1]] },
  { k: 'moss', n: 'Gone green', bg: '#34380e', d: [
    ['The hair', 'Chopped short, with the fringe well above the brow.', .48, .255, 2.4],
    ['The eyes', 'Shadow in the same acid green as the velvet behind her.', .475, .335, 3.2],
    ['The shrug', 'Tinsel yarn, shaggy as a bank of moss.', .32, .55, 2],
    ['The corset', 'Sheer green, with every seam on show.', .495, .60, 2.5],
    ['The beads', 'Wooden beads, slung around the hips.', .53, .885, 2.8],
    ['The skirt', 'Green lace over darker green, so the pattern lights up.', .47, .95, 2.4],
    ['The pose', 'Straight on, arms down. She could have grown there.', .5, .5, 1]] }
];
const SCENES = [
  { k: 'flowers', y: 3, n: 'A hillside, indoors', t: 'A mound of moss, red cloth poured down the steps, sunflowers and daisies, and one flat blue sky.', look: ['#d9a766', '#c9541b', '#ab972d', '#01221a'], set: ['#00516b', '#802611', '#42160a', '#da9723', '#f2d69e'] },
  { k: 'organza', y: 28, n: 'Velvet weather', t: 'Blue velvet swagged across lilac paper, gold velvet thrown over the plinth. Every color in the room is there to make the pink look pinker.', look: ['#d8b3bb', '#e6dade', '#0b1112'], set: ['#885793', '#b68ec0', '#176c93', '#c3ae2a', '#967513'] },
  { k: 'doll', y: 75, n: 'The dollhouse', t: 'Teal damask to the floor, then a slab of yellow. The red socks needed somewhere to glow.', look: ['#100c18', '#8a0f23', '#d2a344', '#d1c5ad'], set: ['#ecc959', '#195c68', '#2b8590', '#6ab4b3', '#d7a833'] },
  { k: 'crown', y: 68, n: 'Behind the curtain', t: 'Red, silver, brocade and blue, hung side by side like the wings of a theater. A checked box to sulk on.', look: ['#766a5e', '#2b2026', '#9f3927', '#a89a8a'], set: ['#2f5f76', '#691614', '#ac2d28', '#123e55', '#704c39'] },
  { k: 'moss', y: 66, n: 'All one green', t: 'A wall of mottled green velvet, so the clothes seem to grow straight out of it. Look at the eyeshadow: same green.', look: ['#37553f', '#554b26', '#2f5a24', '#a9b321'], set: ['#141e03', '#263403', '#484107', '#4e5d0f', '#6f7a18'] },
  { k: 'pond', y: 88, n: 'The edge of the pond', t: 'A real garden this time, late in the day. The umbrella brought flowers of its own.', look: ['#deccb0', '#b65a7a', '#cbb132', '#462743'], set: ['#8396a3', '#a8b4b9', '#4d4420', '#8c5438', '#8a7b26'], pos: '52% 60%' },
  { k: 'post', n: 'One goalpost', t: 'No crowd, no field, only a goalpost and a sky the same green-blue as the jersey.', look: ['#b0cabe', '#89b8ab', '#30322e', '#b39256'], set: ['#1f738a', '#3d9995', '#b89f58', '#cac7a2', '#83723e'], pos: '82% 50%' }
];
{
  const $ = i => document.getElementById(i), phone = matchMedia('not all and (min-width:900px) and (min-aspect-ratio:11/10)');
  const near = (el, box) => box.scrollTo({ left: el.offsetLeft - (box.clientWidth - el.clientWidth) / 2, behavior: 'smooth' });

  // Head to toe
  const st = $('lk-stage'), im = $('lk-img'), dots = $('lk-dots'), list = $('lk-list'), pk = $('lk-picks'); let L = LOOKS[0], at = -1;
  const fit = () => {
    const iw = im.naturalWidth, ih = im.naturalHeight, w = st.clientWidth, h = st.clientHeight; if (!iw || !w) return; const cover = Math.max(w / iw, h / ih), d = L.d[at], z = d && d[4] > 1 ? d[4] : 0, s = z ? cover * z : phone.matches ? Math.min(w / iw, h / ih) : cover;
    const put = (n, v, c) => n * s <= v + 1 ? (v - n * s) / 2 : Math.min(0, Math.max(v - n * s, v * .48 - c * n * s)), x = put(iw, w, d ? d[2] : .5), y = put(ih, h, d ? d[3] : .5);
    im.style.transform = `translate(${x}px,${y}px) scale(${s})`; dots.hidden = !!z; $('lk-all').hidden = !z;
    if (!z) [...dots.children].forEach((b, i) => { b.style.left = x + L.d[i][2] * iw * s + 'px'; b.style.top = y + L.d[i][3] * ih * s + 'px'; });
  };
  const pick = i => { at = i; [...list.children].forEach((li, j) => { const b = li.firstChild; b.setAttribute('aria-expanded', j === i); li.classList.toggle('on', j === i); }); const d = L.d[i]; $('lk-say').innerHTML = d ? `<b>${d[0]}</b>${d[1]}` : `<b>${L.n}</b>${L.d.length} things to notice. Tap the picture to start at the top.`; if (d && phone.matches) near(list.children[i], list); fit(); };
  const look = k => {
    L = LOOKS.find(l => l.k === k); at = -1; st.style.background = L.bg; im.style.transition = 'none'; im.style.opacity = 0; const src = `img/${k}.jpg`; im.onload = () => { pick(-1); im.offsetWidth; im.style.transition = ''; im.style.opacity = 1; }; im.src = src; im.alt = `${L.n}: ${L.d.map(d => d[0].toLowerCase()).join(', ')}`;
    $('lk-name').textContent = L.n; list.innerHTML = L.d.map((d, i) => `<li><button data-i="${i}" aria-expanded="false">${d[0]}</button><p>${d[1]}</p></li>`).join(''); dots.innerHTML = L.d.map((d, i) => d[4] > 1 ? `<button data-i="${i}" aria-label="${d[0]}"></button>` : '<i></i>').join('');
    pk.querySelectorAll('button').forEach(b => { const on = b.dataset.k === k; b.setAttribute('aria-pressed', on); if (on) near(b, pk); });
  };
  pk.innerHTML = LOOKS.map(l => `<button data-k="${l.k}" aria-label="${l.n}"><img loading="lazy" src="th/${l.k}.jpg" alt=""></button>`).join('');
  pk.onclick = e => { const b = e.target.closest('button'); if (b) look(b.dataset.k); };
  list.onclick = dots.onclick = e => { const b = e.target.closest('button'); if (b) { e.stopPropagation(); pick(+b.dataset.i === at ? -1 : +b.dataset.i); } };
  st.onclick = () => pick(at + 1 >= L.d.length ? -1 : at + 1); $('lk-all').onclick = e => { e.stopPropagation(); pick(-1); };
  $('lk-next').onclick = () => pick(at + 1 >= L.d.length ? -1 : at + 1);
  new ResizeObserver(fit).observe(st); look('court');

  // Setting the scene
  const ss = $('sc-stage'), sp = $('sc-picks'); let S;
  const mode = m => { ss.dataset.m = m; $('sc-mode').querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', b.dataset.m === m)); };
  const scene = k => {
    S = SCENES.find(s => s.k === k); const p = phone.matches && S.y != null ? `50% ${S.y}%` : S.pos || '50% 50%'; $('sc-base').src = `img/${k}.jpg`; $('sc-fig').src = `img/fig-${k}.webp`; for (const i of [$('sc-base'), $('sc-fig')]) i.style.objectPosition = p; $('sc-base').alt = `${S.n}: ${S.t}`;
    $('sc-name').textContent = S.n; $('sc-text').textContent = S.t; for (const w of ['look', 'set']) $('pal-' + w).innerHTML = S[w].map(c => `<i style="background:${c}"></i>`).join('');
    sp.querySelectorAll('button').forEach(b => { const on = b.dataset.k === k; b.setAttribute('aria-pressed', on); if (on) near(b, sp); });
  };
  sp.innerHTML = SCENES.map(l => `<button data-k="${l.k}" aria-label="${l.n}"><img loading="lazy" src="th/${l.k}.jpg" alt=""></button>`).join('');
  sp.onclick = e => { const b = e.target.closest('button'); if (b) { scene(b.dataset.k); if (ss.dataset.m === 'all') mode('set'); } };
  $('sc-mode').onclick = e => { const m = e.target.dataset.m; if (m) mode(m); }; ss.onclick = () => mode({ all: 'set', set: 'look', look: 'all' }[ss.dataset.m]); scene('flowers'); mode('all');
}
