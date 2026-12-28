{
  // this spread stays out of the magazine until somebody holds the BLU in the corner for two seconds
  const $ = i => document.getElementById(i),
    all = s => [...document.querySelectorAll(s)],
    room = (window.closetPage = $('runway').closest('.spread')),
    R = +room.firstElementChild.dataset.p,
    next = room.nextElementSibling,
    line = $('contents').querySelector('a[href="#runway"]').parentNode,
    co = $('cover').querySelector('.cl.r'),
    after = line.nextElementSibling,
    coOpen = co.innerHTML,
    coShut = '<a href="#yourturn"><b>Your turn</b>Make your own page</a>';
  const count = d => {
    for (const p of all('.page')) {
      const n = +p.dataset.p;
      if (!room.contains(p) && n >= R) {
        p.dataset.p = n + d;
        const f = p.querySelector('footer span');
        if (f) f.textContent = n + d;
      }
    }
  };
  const hide = () => {
      room.remove();
      line.remove();
      co.innerHTML = coShut;
      count(-2);
    },
    reveal = () => {
      count(2);
      next.before(room);
      after.before(line);
      co.innerHTML = coOpen;
    };
  const keep = v => {
    try {
      v ? localStorage.setItem('blu-closet', 1) : localStorage.removeItem('blu-closet');
    } catch {}
  };
  let open = location.hash === '#closet';
  try {
    open = open || !!localStorage.getItem('blu-closet');
  } catch {}
  if (!open) hide();
  const door = document.querySelector('#bar>a');
  let t, done;
  door.addEventListener('contextmenu', e => e.preventDefault());
  door.addEventListener('pointerdown', () => {
    done = false;
    door.classList.add('hold');
    t = setTimeout(() => {
      done = true;
      door.classList.remove('hold');
      open = !open;
      keep(open);
      if (open) {
        reveal();
        window.recount();
        goPage('runway', true);
      } else {
        goPage('cover', true);
        hide();
        window.recount();
      }
    }, 1900);
  });
  for (const e of ['pointerup', 'pointerleave', 'pointercancel'])
    door.addEventListener(e, () => {
      clearTimeout(t);
      door.classList.remove('hold');
    });
  door.addEventListener(
    'click',
    e => {
      if (done) {
        e.preventDefault();
        e.stopImmediatePropagation();
        done = false;
      }
    },
    true
  );
}
