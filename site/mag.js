// The magazine itself: turning pages, the picture viewer, the magnifier, the moving cover and the inquiry form.
// CHAPTERS and PHOTOS come from source/, by way of the build.
{
  // the 3D code is heavy, so it only loads when a page that needs it is close
  let m;
  const near = e => e.some(i => i === 'round' || i === 'runway');
  addEventListener('blu:page', e => {
    if (!m && !near(e.detail)) return;
    (m ??= import('./runway.js'))
      .then(x => x.open(e.detail))
      .catch(e => {
        console.warn(e);
        m = null;
        document.querySelectorAll('.stage3 .wait').forEach(w => (w.textContent = 'This part needs a newer browser'));
      });
  });
}
{
  const $ = i => document.getElementById(i),
    M = $('mag');
  const calm = matchMedia('(prefers-reduced-motion:reduce)').matches,
    two = matchMedia('(min-width:900px) and (min-aspect-ratio:11/10)');
  let pages,
    spreads,
    cur = 0;
  const units = () => (two.matches ? spreads : pages),
    collect = () => {
      pages = [...M.querySelectorAll('.page')];
      spreads = [...M.querySelectorAll('.spread')];
    };
  collect();
  window.recount = () => {
    collect();
  };

  // chapters: names along the bottom, and a line that fills as you read
  let was;
  $('chaps').innerHTML = CHAPTERS.map(([n, id]) => `<a href="#${id}">${n}</a>`).join('');
  const line = () => {
    const L = CHAPTERS.map((_, i) => pages.filter(p => +p.dataset.c === i && p.dataset.c != null)),
      at = pages.indexOf(two.matches ? spreads[cur].lastElementChild : pages[cur]);
    $('line').innerHTML = L.map((p, i) => {
      const s = pages.indexOf(p[0]),
        n = p.length;
      return `<i style="flex:${Math.max(3, Math.sqrt(n) * 3)}"><u style="width:${Math.max(0, Math.min(1, (at - s + 1) / n)) * 100}%"></u></i>`;
    }).join('');
  };
  // which page we are on
  const label = () => {
    const u = units(),
      e = u[cur],
      ps = two.matches ? [...e.children] : [e],
      end = ps[ps.length - 1],
      a = +ps[0].dataset.p,
      b = +end.dataset.p + (end.classList.contains('wide') ? 1 : 0);
    const c = ps[0].dataset.c ?? end.dataset.c,
      t = (end.dataset.t || ps[0].dataset.t || '').replace(/&rsquo;/g, '\u2019'),
      H = $('here'),
      N =
        cur === 0
          ? 'Cover'
          : ps.some(p => p.id === 'contents')
            ? 'Contents'
            : a >= +pages[pages.length - 1].dataset.p
              ? 'The end'
              : CHAPTERS[c]?.[0] || 'The portfolio issue';
    H.firstChild.textContent = N;
    H.lastChild.textContent = c != null && t !== N ? t : cur === 0 ? (two.matches ? 'Press the arrow to open' : 'Swipe to open') : '';
    document.querySelectorAll('#chaps a').forEach((x, i) => x.toggleAttribute('aria-current', i === +c && c != null));
    if (c !== was) {
      was = c;
      H.classList.remove('new');
      H.offsetWidth;
      H.classList.add('new');
    }
    line();
    $('pv').disabled = cur === 0;
    $('nx').disabled = cur === u.length - 1;
    for (const p of pages) p.classList.remove('on');
    for (const p of ps) p.classList.add('on');
    for (const k of [1, 2, -1])
      units()
        [cur + k]?.querySelectorAll('img[loading]')
        .forEach(i => (i.loading = 'eager'));
    $('hint').classList.remove('on');
    if (ps.some(p => p.classList.contains('ph'))) hint();
    dispatchEvent(new CustomEvent('blu:page', { detail: ps.map(p => p.id) }));
  };

  // on a computer the page really turns: a leaf with this page on the front and the next on the back
  let leaf = null;
  const half = (s, side, W, H) => {
    const d = document.createElement('div'),
      p = s.children[side] && !s.children[0].classList.contains('wide') ? s.children[side] : s.children[0],
      c = p.cloneNode(true),
      wide = p.classList.contains('wide');
    d.className = 'half ' + (side ? 'R' : 'L');
    d.style.cssText = `width:${W}px;height:${H}px`;
    c.classList.add('on');
    if (wide && side) c.style.marginLeft = -W + 'px';
    d.append(c);
    const from = p.querySelectorAll('canvas'),
      to = c.querySelectorAll('canvas');
    from.forEach((a, i) => {
      try {
        to[i].width = a.width;
        to[i].height = a.height;
        to[i].getContext('2d').drawImage(a, 0, 0);
      } catch {}
    });
    c.querySelectorAll('img').forEach(i => (i.loading = 'eager'));
    requestAnimationFrame(() => {
      const a = p.querySelector('.scr'),
        b = c.querySelector('.scr');
      if (a && b) b.scrollTop = a.scrollTop;
    });
    return d;
  };
  const turn = (from, to) => {
    const A = spreads[from],
      B = spreads[to];
    if (calm || !A || !B || A.classList.contains('one') || B.classList.contains('one')) return false;
    const f = A.children[0],
      W = f.offsetWidth / (f.classList.contains('wide') ? 2 : 1),
      H = f.offsetHeight,
      fwd = to > from;
    dispatchEvent(new Event('blu:turn'));
    leaf = document.createElement('div');
    leaf.id = 'leaf';
    leaf.setAttribute('aria-hidden', 'true');
    leaf.innerHTML = `<div class="book" style="width:${W * 2}px;height:${H}px"></div>`;
    const bk = leaf.firstChild,
      L = half(fwd ? A : B, 0, W, H),
      R = half(fwd ? B : A, 1, W, H),
      l = document.createElement('div'),
      F = half(fwd ? A : B, 1, W, H),
      K = half(fwd ? B : A, 0, W, H);
    R.style.left = W + 'px';
    l.className = 'sheet';
    l.style.cssText = `width:${W}px;height:${H}px;left:${W}px`;
    K.classList.add('rear');
    for (const h of [F, K, L, R]) h.insertAdjacentHTML('beforeend', '<i></i>');
    l.append(F, K);
    bk.append(L, R, l);
    $('stage').append(leaf);
    const o = { duration: 950, easing: 'cubic-bezier(.42,.02,.2,1)', fill: 'both', direction: fwd ? 'normal' : 'reverse' },
      dark = (e, k) => e.lastChild.animate(k, { ...o, easing: 'linear' });
    const run = l.animate(
      [
        { transform: 'rotateY(0) skewY(0)' },
        { transform: 'rotateY(-70deg) skewY(-1.4deg)', offset: 0.42 },
        { transform: 'rotateY(-180deg) skewY(0)' }
      ],
      o
    );
    dark(F, [{ opacity: 0 }, { opacity: 0.55, offset: 0.5 }, { opacity: 0.6 }]);
    dark(K, [{ opacity: 0.7 }, { opacity: 0.5, offset: 0.5 }, { opacity: 0 }]);
    dark(R, [{ opacity: 0.5 }, { opacity: 0 }]);
    dark(L, [{ opacity: 0 }, { opacity: 0.4 }]);
    const mine = leaf;
    run.finished
      .catch(() => {})
      .then(() => {
        mine.remove();
        if (leaf === mine) leaf = null;
      });
    return true;
  };
  const go = (i, jump) => {
    const u = units(),
      n = Math.max(0, Math.min(u.length - 1, i)),
      was = cur;
    if (leaf) {
      leaf.remove();
      leaf = null;
    }
    const turned = !jump && two.matches && Math.abs(n - was) === 1 && turn(was, n);
    cur = n;
    M.scrollTo({ left: cur * M.clientWidth, behavior: jump || calm || turned ? 'instant' : 'smooth' });
    label();
  };
  const to = (id, jump) => {
    const p = $(id)?.closest('.page');
    if (p) go(two.matches ? spreads.indexOf(p.parentNode) : pages.indexOf(p), jump);
  };
  window.goPage = to;
  let tick;
  M.addEventListener('scroll', () => {
    clearTimeout(tick);
    tick = setTimeout(() => {
      const n = Math.round(M.scrollLeft / M.clientWidth);
      if (n !== cur) {
        cur = n;
        label();
      }
    }, 90);
  });
  $('pv').onclick = () => go(cur - 1);
  $('nx').onclick = () => go(cur + 1);
  addEventListener('keydown', e => {
    if (
      document.querySelector('dialog[open]') ||
      e.defaultPrevented ||
      /INPUT|TEXTAREA|SELECT/.test(e.target.tagName) ||
      e.target.closest?.('[data-keys]')
    )
      return;
    const d = { ArrowLeft: -1, ArrowRight: 1, PageUp: -1, PageDown: 1 }[e.key];
    if (d) {
      e.preventDefault();
      go(cur + d);
    }
  });
  // scrolling down turns the page too, once whatever is under the finger has nothing left to scroll
  const rest = (el, d) => {
    for (let b = el; b && b !== M; b = b.parentElement)
      if (
        b.scrollHeight > b.clientHeight + 3 &&
        /auto|scroll/.test(getComputedStyle(b).overflowY) &&
        (d > 0 ? b.scrollTop + b.clientHeight < b.scrollHeight - 3 : b.scrollTop > 3)
      )
        return true;
    return false;
  };
  let wheel = 0;
  M.addEventListener(
    'wheel',
    e => {
      if (!two.matches || Math.abs(e.deltaX) > Math.abs(e.deltaY)) return;
      const t = Date.now();
      if (rest(e.target, e.deltaY)) {
        wheel = Math.max(wheel, t - 500);
        return;
      }
      if (e.target.closest('.bits,.pcs,.sw,#gm-end')) return;
      e.preventDefault();
      if (t - wheel > 1000 && Math.abs(e.deltaY) > 12) {
        wheel = t;
        go(cur + (e.deltaY > 0 ? 1 : -1));
      }
    },
    { passive: false }
  );
  let sw = null;
  M.addEventListener(
    'touchstart',
    e => {
      const t = e.touches[0];
      sw =
        e.touches.length > 1 || two.matches || e.target.closest('.stage3,.wrap,.tray,.game,input,textarea,select')
          ? null
          : { x: t.clientX, y: t.clientY, up: rest(e.target, 1), down: rest(e.target, -1) };
    },
    { passive: true }
  );
  M.addEventListener(
    'touchend',
    e => {
      const s = sw,
        t = e.changedTouches[0];
      sw = null;
      if (!s || hold?.live) return;
      const dx = t.clientX - s.x,
        dy = t.clientY - s.y;
      if (Math.abs(dy) < 50 || Math.abs(dy) < Math.abs(dx) * 1.5 || (dy < 0 ? s.up : s.down)) return;
      go(cur + (dy < 0 ? 1 : -1));
    },
    { passive: true }
  );
  M.addEventListener(
    'touchcancel',
    () => {
      sw = null;
    },
    { passive: true }
  );
  // a page with more below fades at the foot
  const more = b => b.classList.toggle('more', b.scrollHeight - b.clientHeight - b.scrollTop > 10);
  const scrs = [...document.querySelectorAll('.scr')];
  for (const b of scrs) b.addEventListener('scroll', () => more(b), { passive: true });
  const mores = () => scrs.forEach(more);
  addEventListener('resize', mores);
  addEventListener('load', mores);
  addEventListener('blu:page', mores);
  document.fonts?.ready.then(mores);
  document.addEventListener('click', e => {
    const a = e.target.closest('a[href^="#"]');
    if (a) {
      e.preventDefault();
      to(a.hash.slice(1), true);
    }
  });
  let wide = two.matches;
  addEventListener('resize', () => {
    if (wide !== two.matches) {
      const p = wide ? spreads[cur].children[0] : pages[cur];
      wide = two.matches;
      cur = two.matches ? spreads.indexOf(p.parentNode) : pages.indexOf(p);
    }
    go(cur, true);
  });

  // every picture, by color, and the viewer
  let set = PHOTOS,
    at = 0;
  const box = $('box');
  const draw = c => {
    set = c === 'All' ? PHOTOS : PHOTOS.filter(p => p[2] === c);
    $('grid').innerHTML = set
      .map((p, i) => `<button data-i="${i}" aria-label="Open: ${p[1]}"><img loading="lazy" src="${asset(`th/${p[0]}.jpg`)}" alt="${p[1]}"></button>`)
      .join('');
    $('filters').innerHTML = ['All', 'Red', 'Yellow', 'Blue', 'Green', 'Earth', 'White', 'Dark']
      .map(k => `<button aria-pressed="${k === c}" data-c="${k}">${k}</button>`)
      .join('');
  };
  draw('All');
  $('filters').addEventListener('click', e => {
    const c = e.target.dataset.c;
    if (c) {
      draw(c);
      document.querySelector(`[data-c="${c}"]`).focus();
    }
  });
  const show = i => {
      at = (i + set.length) % set.length;
      const p = set[at];
      $('big').src = asset(`img/${p[0]}.jpg`);
      $('big').alt = p[1];
      $('cap').textContent = p[3] ? `${p[1]}. ${p[3]}` : p[1];
    },
    single = v => {
      for (const b of [$('bp'), $('bn')]) b.hidden = v;
    };
  window.openPicture = k => {
    set = PHOTOS;
    const i = PHOTOS.findIndex(p => p[0] === k);
    single(false);
    show(Math.max(0, i));
    box.showModal();
  };
  $('grid').addEventListener('click', e => {
    const b = e.target.closest('button');
    if (b) {
      single(false);
      show(+b.dataset.i);
      box.showModal();
    }
  });
  $('bp').onclick = () => show(at - 1);
  $('bn').onclick = () => show(at + 1);
  $('bx').onclick = () => box.close();
  box.addEventListener('keydown', e => {
    if ($('bp').hidden) return;
    if (e.key === 'ArrowLeft') show(at - 1);
    if (e.key === 'ArrowRight') show(at + 1);
  });

  // saving a picture somebody made. Where the page may not save files, it shows the picture to hold and keep
  let dl = null;
  (async () => {
    try {
      dl = await window.claude?.use?.('downloads');
    } catch {}
  })();
  window.keepPicture = async (canvas, name, title) => {
    const blob = await new Promise(r => canvas.toBlob(r, 'image/png'));
    if (dl) {
      try {
        await dl.save({ filename: name, data: blob });
        return true;
      } catch (e) {
        if (/cancel|denied|abort|dismiss/i.test(e?.code + ' ' + e?.message)) return false;
      }
    }
    if (!window.claude)
      try {
        // on its own address the browser can save it: a phone offers its share sheet, a computer downloads
        const f = new File([blob], name, { type: 'image/png' });
        if (matchMedia('(pointer:coarse)').matches && navigator.canShare?.({ files: [f] })) {
          await navigator.share({ files: [f], title });
          return true;
        }
        const l = document.createElement('a');
        l.href = URL.createObjectURL(blob);
        l.download = name;
        document.body.append(l);
        l.click();
        l.remove();
        setTimeout(() => URL.revokeObjectURL(l.href), 9000);
        return true;
      } catch (e) {
        if (e?.name === 'AbortError') return false;
      }
    $('big').src = URL.createObjectURL(blob);
    $('big').alt = title;
    $('cap').textContent = title + '. Press and hold the picture to save it.';
    single(true);
    box.showModal();
    return false;
  };

  // Cloudflare scrambles email addresses in the page to hide them from robots, and relies on a script of its own to put
  // them back. Blu's address is filled in here as well, so it is always right.
  for (const e of document.querySelectorAll('[data-mail]')) {
    if (e.dataset.mail !== 'link') e.textContent = EMAIL;
    if (e.tagName === 'A') e.href = 'mailto:' + EMAIL;
  }

  // the inquiry form
  $('ask').addEventListener('submit', e => {
    e.preventDefault();
    const w = $('f-when').value.trim();
    $('txt').textContent =
      `Hi Blu, I'm ${$('f-name').value.trim()}. I'm looking for: ${$('f-kind').value.toLowerCase()}.${w ? ` Timing: ${w}.` : ''}\n\n${$('f-msg').value.trim()}`;
    $('mail').href =
      `mailto:${EMAIL}?subject=${encodeURIComponent($('f-kind').value + ' for ' + $('f-name').value.trim())}&body=${encodeURIComponent($('txt').textContent)}`;
    $('out').classList.add('on');
    $('copy').textContent = 'Copy message';
    $('out').scrollIntoView({ block: 'nearest', inline: 'nearest' });
  });
  $('copy').onclick = async () => {
    try {
      await navigator.clipboard.writeText($('txt').textContent);
      $('copy').textContent = 'Copied';
    } catch {
      getSelection().selectAllChildren($('txt'));
      $('copy').textContent = 'Selected, now copy it';
    }
  };

  // the magnifier: hold any photo to see the cloth up close
  const lp = $('loupe');
  let hold = null,
    seen = false;
  try {
    seen = localStorage.getItem('blu-loupe');
  } catch {}
  const hint = () => {
    if (seen) return;
    seen = true;
    try {
      localStorage.setItem('blu-loupe', 1);
    } catch {}
    const h = $('hint');
    setTimeout(() => {
      if (!units()[cur].querySelector?.('.ph') && !units()[cur].classList.contains('ph')) {
        seen = false;
        return;
      }
      h.classList.add('on');
      setTimeout(() => h.classList.remove('on'), 5200);
    }, 900);
  };
  const glass = e => {
    const { im } = hold,
      b = im.getBoundingClientRect(),
      s = getComputedStyle(im),
      iw = im.naturalWidth,
      ih = im.naturalHeight,
      k = s.objectFit === 'contain' ? Math.min(b.width / iw, b.height / ih) : Math.max(b.width / iw, b.height / ih),
      [ox, oy] = s.objectPosition.split(' ').map(v => parseFloat(v) / 100),
      x = e.clientX - b.x,
      y = e.clientY - b.y;
    const u = (x - (b.width - iw * k) * ox) / k,
      v = (y - (b.height - ih * k) * oy) / k,
      D = lp.offsetWidth,
      z = Math.max(2.3 * k, Math.min(3.4 * k, 1.15)),
      up = e.pointerType === 'mouse' ? 0 : D * 0.62;
    lp.style.transform = `translate(${e.clientX - D / 2}px,${Math.max(4 - D * 0.1, e.clientY - D / 2 - up)}px)`;
    lp.style.backgroundImage = `url("${im.currentSrc || im.src}")`;
    lp.style.backgroundSize = `${iw * z}px ${ih * z}px`;
    lp.style.backgroundPosition = `${D / 2 - u * z}px ${D / 2 - v * z}px`;
  };
  const drop = () => {
    if (!hold) return;
    clearTimeout(hold.t);
    lp.classList.remove('on');
    const h = hold;
    hold = null;
    if (h.live)
      addEventListener(
        'click',
        e => {
          e.stopPropagation();
          e.preventDefault();
        },
        { capture: true, once: true, signal: AbortSignal.timeout(80) }
      );
  };
  M.addEventListener('pointerdown', e => {
    const im = e.target.closest('.ph>img,.wide:not(.duo):not(.table)>img,.sm img,.four img');
    if (!im || e.button || !im.naturalWidth) return;
    hold = { im, x: e.clientX, y: e.clientY, last: e };
    hold.t = setTimeout(
      () => {
        if (!hold) return;
        hold.live = true;
        glass(hold.last);
        lp.classList.add('on');
        $('hint').classList.remove('on');
      },
      e.pointerType === 'mouse' ? 140 : 300
    );
  });
  addEventListener('pointermove', e => {
    if (!hold) return;
    hold.last = e;
    if (hold.live) glass(e);
    else if (Math.hypot(e.clientX - hold.x, e.clientY - hold.y) > 9) drop();
  });
  for (const t of ['pointerup', 'pointercancel', 'blur']) addEventListener(t, drop);
  M.addEventListener(
    'touchmove',
    e => {
      if (hold?.live) e.preventDefault();
    },
    { passive: false }
  );
  M.addEventListener('contextmenu', e => {
    if (e.target.closest('.ph,.wide,.sm') && matchMedia('(pointer:coarse)').matches) e.preventDefault();
  });
  M.addEventListener('dragstart', e => {
    if (e.target.tagName === 'IMG') e.preventDefault();
  });

  // the cover moves: hair and feathers lift in the wind, and sand runs along the dunes.
  // Two canvases do it, each on top of the still photo it moves. A phone that is short of memory can hand the graphics
  // chip an empty picture, which draws as solid black, so black is never painted: the still photo shows through instead.
  const VS = 'attribute vec2 p;varying vec2 v;void main(){v=vec2(p.x*.5+.5,.5-p.y*.5);gl_Position=vec4(p,0.,1.);}';
  const FS = `precision highp float;varying vec2 v;uniform sampler2D img,msk;uniform vec2 s,o;uniform float t,front;
float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
void main(){vec2 u=v*s+o;vec3 m=texture2D(msk,u).rgb;float g=.72+.5*n(vec2(t*.35,1.));
float a=sin(u.x*8.+t*1.15+sin(u.y*7.+t*.7)*1.4),b=sin(u.y*10.-t*.9+sin(u.x*8.+t*.4)*1.3);
vec2 d=m.r*vec2(a*.0062+.0024,b*.0036)*g;float q=n(u*vec2(46.,34.)+vec2(t*1.5,t*.6))-.5;d+=m.g*g*vec2(q*.0085+a*.0024,q*.0052+b*.0012);
vec4 c=texture2D(img,u+d);if(c.r+c.g+c.b<.01){gl_FragColor=vec4(0.);return;}if(front<.5){float w=n(vec2(u.x*3.2+t*.62,u.y*78.+sin(u.x*5.)*3.))*n(vec2(u.x*9.+t*1.7,u.y*26.));c.rgb=mix(c.rgb,vec3(.98,.93,.87),m.b*smoothstep(.34,.85,w)*.55);}
gl_FragColor=c;}`;
  const alive = async (im, msk, front) => {
    await Promise.all([im.decode(), msk.decode()]);
    const cv = document.createElement('canvas'),
      gl = cv.getContext('webgl', { alpha: true, premultipliedAlpha: true, antialias: false, preserveDrawingBuffer: false });
    if (!gl) return null;
    const sh = (t, s) => {
        const x = gl.createShader(t);
        gl.shaderSource(x, s);
        gl.compileShader(x);
        if (!gl.getShaderParameter(x, gl.COMPILE_STATUS)) throw gl.getShaderInfoLog(x);
        return x;
      },
      pr = gl.createProgram();
    gl.attachShader(pr, sh(gl.VERTEX_SHADER, VS));
    gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, FS));
    gl.linkProgram(pr);
    gl.useProgram(pr);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.bindAttribLocation(pr, 0, 'p');
    gl.vertexAttribPointer(gl.getAttribLocation(pr, 'p'), 2, gl.FLOAT, false, 0, 0);
    const U = k => gl.getUniformLocation(pr, k);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
    const slots = [gl.createTexture(), gl.createTexture()];
    const send = () =>
      [im, msk].forEach((x, i) => {
        gl.activeTexture(gl.TEXTURE0 + i);
        gl.bindTexture(gl.TEXTURE_2D, slots[i]);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, x);
        for (const [a, b] of [
          [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE],
          [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE],
          [gl.TEXTURE_MIN_FILTER, gl.LINEAR]
        ])
          gl.texParameteri(gl.TEXTURE_2D, a, b);
      });
    send();
    gl.uniform1i(U('img'), 0);
    gl.uniform1i(U('msk'), 1);
    gl.uniform1f(U('front'), front ? 1 : 0);
    const S = U('s'),
      O = U('o'),
      T = U('t');
    im.after(cv);
    // did the picture arrive? Looks at a few points of what was just drawn
    const arrived = () => {
      const dot = new Uint8Array(4);
      return [0.3, 0.5, 0.7].some(x =>
        [0.6, 0.7, 0.8].some(y => {
          gl.readPixels((x * cv.width) | 0, (y * cv.height) | 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, dot);
          return dot[3] > 0;
        })
      );
    };
    const draw = t => {
      const w = im.clientWidth,
        h = im.clientHeight,
        d = Math.min(devicePixelRatio, 2);
      if (!w) return;
      if (cv.width !== Math.round(w * d) || cv.height !== Math.round(h * d)) {
        cv.width = Math.round(w * d);
        cv.height = Math.round(h * d);
      }
      gl.viewport(0, 0, cv.width, cv.height);
      const k = Math.max(w / im.naturalWidth, h / im.naturalHeight),
        sx = w / (im.naturalWidth * k),
        sy = h / (im.naturalHeight * k);
      gl.uniform2f(S, sx, sy);
      gl.uniform2f(O, (1 - sx) / 2, 0);
      gl.uniform1f(T, t);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    };
    return { draw, send, arrived, look: 0, tries: 0 };
  };
  if (!calm)
    (async () => {
      try {
        const [b, f] = $('cover').querySelectorAll('img'),
          m = new Image();
        m.src = asset('img/cover-mask.png');
        const A = await alive(b, m, 0),
          F = await alive(f, m, 1);
        if (!A || !F) return;
        const step = ms => {
          if (cur === 0 && !document.hidden)
            for (const c of [A, F]) {
              c.draw(ms / 1000);
              if (ms < c.look) continue;
              // empty: send the picture again, waiting a little longer each time
              if (c.arrived() || c.tries > 5) c.look = Infinity;
              else (c.send(), (c.look = ms + 700 * ++c.tries));
            }
          requestAnimationFrame(step);
        };
        requestAnimationFrame(step);
        // coming back from another app is when phones drop pictures, so look again
        document.addEventListener('visibilitychange', () => {
          for (const c of [A, F]) c.look = c.tries = 0;
        });
        $('cover').classList.add('live');
      } catch (e) {
        console.warn('cover stays still', e);
      }
    })();

  if (location.hash) to(location.hash.slice(1), true);
  label();
}
