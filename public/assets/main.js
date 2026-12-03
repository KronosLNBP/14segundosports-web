// Menú móvil
const burger = document.querySelector('.burger');
const menu = document.getElementById('menu');
burger?.addEventListener('click', () => {
  const abierto = menu.classList.toggle('abierto');
  burger.setAttribute('aria-expanded', String(abierto));
});

// Filtros por liga o por tipo (chips)
document.querySelectorAll('.chips').forEach((grupo) => {
  const attr = grupo.dataset.attr || 'liga';
  grupo.addEventListener('click', (ev) => {
    const btn = ev.target.closest('.chip');
    if (!btn) return;
    grupo.querySelectorAll('.chip').forEach((c) => c.classList.toggle('on', c === btn));
    const f = btn.dataset.filtro;
    document.querySelectorAll(`main [data-${attr}]`).forEach((el) => {
      el.classList.toggle('oculto', f !== '*' && el.dataset[attr] !== f);
    });
    // Oculta secciones que quedaron vacías
    document.querySelectorAll('main section.filtrable').forEach((s) => {
      const items = s.querySelectorAll(`[data-${attr}]`);
      s.classList.toggle('oculto', items.length > 0 && [...items].every((i) => i.classList.contains('oculto')));
    });
  });
});

// Buscador simple
document.querySelectorAll('[data-buscar]').forEach((input) => {
  input.addEventListener('input', () => {
    const q = input.value.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
    document.querySelectorAll(input.dataset.buscar).forEach((el) => {
      const t = el.textContent.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
      el.classList.toggle('oculto', !t.includes(q));
    });
  });
});

// Menú por deporte: clic abre/cierra (táctil y móvil); en escritorio también abre al pasar el mouse
const esMovil = () => window.matchMedia('(max-width: 1180px)').matches;
document.querySelectorAll('.mm').forEach((mm) => {
  const btn = mm.querySelector('.mm-btn');
  btn.addEventListener('click', (ev) => {
    const tactil = window.matchMedia('(hover: none)').matches;
    if (!esMovil() && !tactil) return; // en escritorio con mouse el enlace lleva a la portada del deporte
    if (!mm.classList.contains('abierto')) {
      ev.preventDefault();
      document.querySelectorAll('.mm.abierto').forEach((o) => { if (o !== mm) { o.classList.remove('abierto'); o.querySelector('.mm-btn').setAttribute('aria-expanded', 'false'); } });
      mm.classList.add('abierto');
      btn.setAttribute('aria-expanded', 'true');
    } else if (esMovil()) {
      ev.preventDefault();
      mm.classList.remove('abierto');
      btn.setAttribute('aria-expanded', 'false');
    }
  });
  mm.addEventListener('mouseenter', () => btn.setAttribute('aria-expanded', 'true'));
  mm.addEventListener('mouseleave', () => btn.setAttribute('aria-expanded', 'false'));
});
document.addEventListener('click', (ev) => {
  if (!ev.target.closest('.mm')) document.querySelectorAll('.mm.abierto').forEach((o) => o.classList.remove('abierto'));
});
document.addEventListener('keydown', (ev) => {
  if (ev.key === 'Escape') document.querySelectorAll('.mm.abierto').forEach((o) => o.classList.remove('abierto'));
});

// ---------- Carrusel principal ----------
(() => {
  const car = document.querySelector('.carrusel');
  if (!car) return;
  const slides = [...car.querySelectorAll('.slide')];
  const dots = [...car.querySelectorAll('.dot')];
  if (slides.length < 2) return;
  let i = 0, t;
  const ir = (n) => {
    i = (n + slides.length) % slides.length;
    slides.forEach((s, k) => { s.classList.toggle('on', k === i); s.setAttribute('aria-hidden', String(k !== i)); });
    dots.forEach((d, k) => d.classList.toggle('on', k === i));
  };
  const auto = () => { clearInterval(t); if (!matchMedia('(prefers-reduced-motion: reduce)').matches) t = setInterval(() => ir(i + 1), 7000); };
  dots.forEach((d, k) => d.addEventListener('click', () => { ir(k); auto(); }));
  car.querySelector('.car-nav.prev')?.addEventListener('click', () => { ir(i - 1); auto(); });
  car.querySelector('.car-nav.next')?.addEventListener('click', () => { ir(i + 1); auto(); });
  car.addEventListener('mouseenter', () => clearInterval(t));
  car.addEventListener('mouseleave', auto);
  let x0 = null;
  car.addEventListener('touchstart', (e) => { x0 = e.touches[0].clientX; }, { passive: true });
  car.addEventListener('touchend', (e) => { if (x0 === null) return; const dx = e.changedTouches[0].clientX - x0; if (Math.abs(dx) > 40) { ir(i + (dx < 0 ? 1 : -1)); auto(); } x0 = null; });
  auto();
})();

// ---------- Filtros del mosaico (chips + selector de liga) ----------
document.querySelectorAll('[data-mosaico]').forEach((ctrl) => {
  const grid = document.querySelector(ctrl.dataset.mosaico);
  if (!grid) return;
  const aplicar = (f) => {
    grid.querySelectorAll('.tile').forEach((t) => t.classList.toggle('oculto', f !== '*' && !(t.dataset.f || '').split(' ').includes(f)));
  };
  if (ctrl.tagName === 'SELECT') {
    ctrl.addEventListener('change', () => {
      document.querySelectorAll('.chips-check .chip').forEach((c) => c.classList.toggle('on', c.dataset.f === '*'));
      aplicar(ctrl.value);
    });
  } else {
    ctrl.addEventListener('click', (ev) => {
      const b = ev.target.closest('.chip'); if (!b) return;
      ctrl.querySelectorAll('.chip').forEach((c) => c.classList.toggle('on', c === b));
      const sel = document.querySelector('select[data-mosaico]'); if (sel) sel.value = '*';
      aplicar(b.dataset.f);
    });
  }
});

// ---------- Flechas del ticker ----------
document.querySelectorAll('.ticker').forEach((tk) => {
  const row = tk.querySelector('.ticker-row');
  tk.querySelector('.tk-nav.prev')?.addEventListener('click', () => row.scrollBy({ left: -row.clientWidth * 0.8 }));
  tk.querySelector('.tk-nav.next')?.addEventListener('click', () => row.scrollBy({ left: row.clientWidth * 0.8 }));
});

// ---------- Galería ----------
document.querySelectorAll('.galeria').forEach((g) => {
  const tabs = [...g.querySelectorAll('.gal-tab')];
  const sets = [...g.querySelectorAll('.gal-set')];
  let s = 0;
  const foto = (d) => {
    const imgs = [...sets[s].querySelectorAll('img')];
    let k = imgs.findIndex((im) => im.classList.contains('on'));
    k = (k + d + imgs.length) % imgs.length;
    imgs.forEach((im, n) => im.classList.toggle('on', n === k));
  };
  tabs.forEach((t, n) => t.addEventListener('click', () => {
    s = n;
    tabs.forEach((x) => x.classList.toggle('on', x === t));
    sets.forEach((x, m) => x.classList.toggle('on', m === n));
  }));
  g.querySelector('.gal-nav.prev')?.addEventListener('click', () => foto(-1));
  g.querySelector('.gal-nav.next')?.addEventListener('click', () => foto(1));
});
