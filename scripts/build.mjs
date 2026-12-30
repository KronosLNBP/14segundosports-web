// Generador del sitio 14 Segundos Sports. Sin dependencias: solo Node 18+.
// Uso: node scripts/build.mjs   → genera ./dist
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { markdown, parseFrontmatter, escapeHtml as e } from './lib/markdown.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
// Prefijo de ruta: vacío con dominio propio; "/nombre-repo" si se sirve en usuario.github.io/nombre-repo
const BASE = (process.env.BASE_PATH || '').replace(/\/$/, '');
// También las rutas de fondos en línea (--img:url('/img/...')): slider y mosaico.
const conBase = (html) => (BASE ? html.replace(/(href|src|action)="\/(?!\/)/g, `$1="${BASE}/`).replace(/url\((['"]?)\/(?!\/)/g, `url($1${BASE}/`) : html);
const DIST = path.join(ROOT, 'dist');
const readJSON = (p) => JSON.parse(fs.readFileSync(path.join(ROOT, p), 'utf8'));
// Versión de archivos estáticos (evita que el navegador use CSS/JS viejos tras cada publicación)
import crypto from 'node:crypto';
const ver = (rel) => crypto.createHash('md5').update(fs.readFileSync(path.join(ROOT, 'public', rel))).digest('hex').slice(0, 10);
const V_CSS = ver('assets/styles.css');
const V_JS = ver('assets/main.js');

// ---------- Datos ----------
const site = readJSON('site.config.json');
const ligas = readJSON('data/ligas.json');
const ligaById = Object.fromEntries(ligas.map((l) => [l.id, l]));
const juegosData = readJSON('data/juegos.json');
const posicionesData = readJSON('data/posiciones.json');
const lideresData = readJSON('data/lideres.json');
const picksData = readJSON('data/picks.json');
const videosData = readJSON('data/videos.json');
const DEMO = !!picksData.demo; // picks en modo demostración

const errores = [];
const avisos = [];

function leerCarpeta(dir) {
  const abs = path.join(ROOT, dir);
  if (!fs.existsSync(abs)) return [];
  return fs.readdirSync(abs).filter((f) => f.endsWith('.md')).map((f) => {
    const { data, body } = parseFrontmatter(fs.readFileSync(path.join(abs, f), 'utf8'));
    return { ...data, slug: f.replace(/\.md$/, '').replace(/^\d{4}-\d{2}-\d{2}-/, ''), archivo: `${dir}/${f}`, html: markdown(body) };
  });
}

const hoyISO = new Date().toISOString().slice(0, 10);
const noticias = leerCarpeta('content/noticias')
  .filter((n) => {
    if (n.borrador) { avisos.push(`Borrador (no se publica): ${n.archivo}`); return false; }
    return true;
  })
  .map((n) => ({ ...n, fecha: String(n.fecha || '').slice(0, 10) }))
  .sort((a, b) => b.fecha.localeCompare(a.fecha) || a.archivo.localeCompare(b.archivo));
const paginas = leerCarpeta('content/paginas');

// Validaciones
for (const n of noticias) {
  if (!n.titulo) errores.push(`Falta "titulo" en ${n.archivo}`);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(n.fecha)) errores.push(`Fecha inválida en ${n.archivo} (usa AAAA-MM-DD)`);
  if (n.liga && !ligaById[n.liga]) errores.push(`Liga desconocida "${n.liga}" en ${n.archivo}`);
}
const slugs = new Set();
for (const n of noticias) {
  if (slugs.has(n.slug)) errores.push(`Slug repetido: ${n.slug}`);
  slugs.add(n.slug);
}
for (const p of picksData.picks) {
  const l = ligaById[p.liga];
  if (!l) errores.push(`Pick con liga desconocida: ${p.id}`);
  else if (!l.picks) errores.push(`Pick NO permitido en ${l.nombre} (${p.id}). Las reglas prohíben picks en esta liga.`);
  if (!['pendiente', 'ganado', 'perdido', 'push'].includes(p.resultado)) errores.push(`Resultado inválido en pick ${p.id}`);
}
for (const [nombre, d] of Object.entries({ juegos: juegosData, posiciones: posicionesData, lideres: lideresData, picks: picksData, videos: videosData })) {
  if (d.ejemplo) avisos.push(`data/${nombre}.json todavía tiene DATOS DE EJEMPLO`);
}
if (picksData.demo) avisos.push('Picks en MODO DEMO (data/picks.json → "demo": true)');
const notasEjemplo = noticias.filter((n) => n.ejemplo).length;
if (notasEjemplo) avisos.push(`${notasEjemplo} notas marcadas como ejemplo`);

if (errores.length) {
  console.error('\n✖ El sitio no se construyó por estos errores:\n' + errores.map((x) => '  - ' + x).join('\n'));
  process.exit(1);
}

// ---------- Utilidades ----------
const MESES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
const DIAS = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];
function fechaCorta(iso) {
  const [y, m, d] = iso.split('-').map(Number);
  return `${d} ${MESES[m - 1]} ${y}`;
}
function fechaLarga(iso) {
  const [y, m, d] = iso.split('-').map(Number);
  const dia = DIAS[new Date(Date.UTC(y, m - 1, d)).getUTCDay()];
  return `${dia} ${d} de ${['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'][m - 1]}`;
}
const urlNota = (n) => `/noticias/${n.slug}/`;
const badge = (ligaId, enlace = true) => {
  const l = ligaById[ligaId];
  if (!l) return '';
  return enlace
    ? `<a class="badge" style="--c:${l.color}" href="/ligas/${l.id}/">${e(l.nombre)}</a>`
    : `<span class="badge" style="--c:${l.color}">${e(l.nombre)}</span>`;
};
const groupBy = (arr, fn) => arr.reduce((acc, x) => ((acc[fn(x)] ||= []).push(x), acc), {});

function escribir(ruta, html) {
  const file = path.join(DIST, ruta.replace(/^\//, ''), ruta.endsWith('/') ? 'index.html' : '');
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, conBase(html));
}

// ---------- Componentes ----------
function marcador(j, compacto = false) {
  const l = ligaById[j.liga];
  const fin = j.estado === 'final';
  const vivo = j.estado === 'en-vivo';
  const estado = vivo ? `<span class="vivo">● EN VIVO</span> ${e(j.periodo || '')}` : fin ? 'Final' : `${e(j.hora || '')} h`;
  const ganaL = fin && j.local.puntos > j.visita.puntos;
  const ganaV = fin && j.visita.puntos > j.local.puntos;
  const fila = (t, gana) => `<div class="eq${gana ? ' gana' : ''}"><span class="ab">${e(t.abrev)}</span><span class="nm">${e(t.nombre)}</span><span class="pts">${t.puntos ?? ''}</span></div>`;
  return `<article class="score${compacto ? ' compacto' : ''}" data-liga="${e(j.liga)}" style="--c:${l?.color || '#3a3a40'}">
    <header><span class="lg" style="--c:${l?.color}">${e(l?.nombre || '')}</span><span class="st">${estado}</span></header>
    ${fila(j.visita, ganaV)}${fila(j.local, ganaL)}
    ${!compacto && (j.fase || j.serie) ? `<footer>${e([j.fase, j.serie].filter(Boolean).join(' · '))}</footer>` : ''}
  </article>`;
}

function tarjetaNota(n, grande = false) {
  const l = ligaById[n.liga];
  const img = n.imagen
    ? `<img src="${e(n.imagen)}" alt="" loading="lazy">`
    : `<div class="ph" style="--c:${l?.color || '#ff6b00'}"><span>${e(l?.nombre || n.categoria || '14S')}</span></div>`;
  return `<article class="card${grande ? ' grande' : ''}">
    <a class="media" href="${urlNota(n)}">${img}</a>
    <div class="txt">
      <div class="meta">${badge(n.liga)}${n.categoria ? `<span class="cat">${e(n.categoria)}</span>` : ''}<time>${fechaCorta(n.fecha)}</time>${n.ejemplo ? '<span class="ej">Ejemplo</span>' : ''}</div>
      <h3><a href="${urlNota(n)}">${e(n.titulo)}</a></h3>
      ${n.resumen ? `<p>${e(n.resumen)}</p>` : ''}
    </div>
  </article>`;
}

const embedYoutube = (id) => `<div class="embed"><iframe src="https://www.youtube-nocookie.com/embed/${e(id)}" title="Video de YouTube" loading="lazy" allow="encrypted-media; picture-in-picture" allowfullscreen></iframe></div>`;

function tarjetaVideo(v) {
  const l = ligaById[v.liga];
  const tipos = { highlight: 'Highlight', resumen: 'Resumen', 'en-vivo': 'En vivo', 'a-fondo': 'A Fondo', retro: 'Retro 14s' };
  const href = v.youtube ? `https://www.youtube.com/watch?v=${e(v.youtube)}` : v.tiktok || '#';
  const thumb = v.youtube
    ? `<img src="https://i.ytimg.com/vi/${e(v.youtube)}/hqdefault.jpg" alt="" loading="lazy">`
    : `<div class="ph" style="--c:${l?.color || '#ff6b00'}"></div>`;
  return `<article class="video" data-tipo="${e(v.tipo)}">
    <a href="${href}" ${href !== '#' ? 'target="_blank" rel="noopener"' : ''}>
      <div class="vmedia">${thumb}<span class="play" aria-hidden="true">▶</span><span class="dur">${e(tipos[v.tipo] || v.tipo)}</span></div>
      <h3>${e(v.titulo)}</h3>
    </a>
    <div class="meta">${badge(v.liga)}${v.fecha ? `<time>${fechaCorta(v.fecha)}</time>` : ''}</div>
  </article>`;
}

function tablaPosiciones(t, max = Infinity) {
  return t.grupos.map((g) => {
    const filas = [...g.equipos]
      .map((x) => ({ ...x, pct: x.g + x.p ? x.g / (x.g + x.p) : 0 }))
      .sort((a, b) => b.pct - a.pct);
    const lider = filas[0];
    return `<div class="tabla">
      ${t.grupos.length > 1 || g.nombre !== 'General' ? `<h4>${e(g.nombre)}</h4>` : ''}
      <table><thead><tr><th>#</th><th class="izq">Equipo</th><th>G</th><th>P</th><th>%</th><th>JD</th></tr></thead><tbody>
      ${filas.slice(0, max).map((x, i) => `<tr><td>${i + 1}</td><td class="izq">${e(x.equipo)}</td><td>${x.g}</td><td>${x.p}</td><td>${x.pct.toFixed(3).replace(/^0/, '')}</td><td>${i === 0 ? '—' : (((lider.g - x.g) + (x.p - lider.p)) / 2).toFixed(1)}</td></tr>`).join('')}
      </tbody></table></div>`;
  }).join('');
}

function bloqueLideres(c) {
  return `<div class="lider-cat">
    <h4>${e(c.categoria)} <small>${e(c.abrev)}</small></h4>
    <ol>${c.jugadores.map((j) => `<li><span class="nm">${e(j.nombre)}<small>${e(j.equipo)}</small></span><b>${j.valor}</b></li>`).join('')}</ol>
  </div>`;
}

function recordPicks() {
  const r = { ganado: 0, perdido: 0, push: 0, unidades: 0 };
  for (const p of picksData.picks) {
    if (p.resultado === 'ganado') {
      r.ganado++;
      const m = Number(p.momio);
      r.unidades += (p.unidades || 1) * (m > 0 ? m / 100 : 100 / Math.abs(m));
    } else if (p.resultado === 'perdido') { r.perdido++; r.unidades -= p.unidades || 1; }
    else if (p.resultado === 'push') r.push++;
  }
  const tot = r.ganado + r.perdido;
  r.pct = tot ? Math.round((r.ganado / tot) * 100) : 0;
  return r;
}

const chipsLigas = (ids, todas = 'Todas') => `<div class="chips" role="tablist">
  <button class="chip on" data-filtro="*">${todas}</button>
  ${ids.map((id) => `<button class="chip" data-filtro="${e(id)}">${e(ligaById[id]?.nombre || id)}</button>`).join('')}
</div>`;

// Enlaces viejos de WordPress: /?p=ID y /?page_id=ID → URL nueva
const WP_PAGINAS = { 3796: '/nosotros/', 3847: '/servicios/', 3856: '/ceo/', 3878: '/fiba-3x3/', 3906: '/podcast/', 3981: '/partners/', 4024: '/contacto/', 4060: '/ultimate-basketball-academy/' };
const redirWP = (() => {
  const mapa = { ...Object.fromEntries(Object.entries(WP_PAGINAS).map(([k, v]) => ['page_id=' + k, v])) };
  for (const n of noticias) if (n.wp_id) mapa['p=' + n.wp_id] = urlNota(n);
  return `<script>(function(){var m=${JSON.stringify(mapa)};var q=location.search.slice(1).split('&');for(var i=0;i<q.length;i++){if(m[q[i]]){location.replace(document.querySelector('link[rel=icon]').href.split('assets/favicon.svg')[0]+m[q[i]].slice(1));return;}}})();</script>`;
})();

// ---------- Menú por deporte (estilo ESPN) ----------
const ligaIcono = (l) => `<span class="lg-ico" style="--c:${l.color}">${e(l.abrev || l.nombre.slice(0, 3))}</span>`;
function megaMenu(m) {
  const sec = site.secciones?.[m.seccion];
  const ls = ligas.filter((l) => l.seccion === m.seccion);
  const grupos = (sec?.grupos || [...new Set(ls.map((l) => l.grupo))]).map((g) => [g, ls.filter((l) => l.grupo === g)]).filter(([, x]) => x.length);
  const base = m.url;
  const accesos = [['Portada', base], ['Resultados', base + '#resultados'], ['Calendario', base + '#calendario'], ['Posiciones', base + '#posiciones'], ['Estadísticas', base + '#estadisticas'], ['Ligas', base + '#ligas']];
  return `<div class="mm">
    <a class="mm-btn" href="${base}" aria-haspopup="true" aria-expanded="false">${e(m.titulo)}<span class="chev" aria-hidden="true"></span></a>
    <div class="mm-panel" role="menu">
      <div class="mm-accesos">${accesos.map(([t, u]) => `<a href="${u}">${t}</a>`).join('')}</div>
      <div class="mm-grupos" style="--cols:${grupos.length}">
        ${grupos.map(([g, xs]) => `<div class="mm-grupo"><h4>${e(g)}</h4>${xs.map((l) => `<a class="mm-liga" href="/ligas/${l.id}/">${ligaIcono(l)}<span><b>${e(l.nombre)}</b>${l.nota ? `<small>${e(l.nota)}</small>` : ''}</span></a>`).join('')}</div>`).join('')}
      </div>
    </div>
  </div>`;
}

// ---------- Publicidad (Google AdSense) ----------
const ADS = site.adsense || {};
const ADS_ID = (ADS.cliente || '').trim();
if (ADS_ID && !/^ca-pub-\d{10,20}$/.test(ADS_ID)) errores.push(`adsense.cliente inválido: "${ADS_ID}" (formato ca-pub-0000000000000000)`);
const adsEn = (ruta) => !!ADS_ID && !(ADS.excluir || []).some((x) => ruta.startsWith(x));
const anuncio = (clave, ruta) => {
  const slot = (ADS.bloques || {})[clave];
  if (!adsEn(ruta) || !slot) return '';
  return `<aside class="anuncio" aria-label="Publicidad"><span class="anuncio-k">Publicidad</span><ins class="adsbygoogle" style="display:block" data-ad-client="${e(ADS_ID)}" data-ad-slot="${e(slot)}" data-ad-format="auto" data-full-width-responsive="true"></ins><script>(adsbygoogle = window.adsbygoogle || []).push({});</script></aside>`;
};

// Íconos de redes (SVG en línea, sin dependencias)
const ICONOS_RED = {
  Instagram: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="3" width="18" height="18" rx="5" fill="none" stroke="currentColor" stroke-width="2"/><circle cx="12" cy="12" r="4.2" fill="none" stroke="currentColor" stroke-width="2"/><circle cx="17.4" cy="6.6" r="1.3" fill="currentColor"/></svg>',
  Facebook: '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M13.5 21v-7.5h2.6l.4-3h-3V8.6c0-.9.3-1.5 1.6-1.5h1.6V4.4c-.3 0-1.2-.1-2.3-.1-2.3 0-3.9 1.4-3.9 4v2.2H7.9v3h2.6V21z"/></svg>',
  TikTok: '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M16.6 3c.4 2.2 1.8 3.6 4 3.8v3.1c-1.5 0-2.8-.4-4-1.2v6.1c0 3.4-2.6 5.9-5.8 5.9S5 18.2 5 15c0-3.4 2.9-6 6.4-5.6v3.2c-1.5-.4-3.2.6-3.2 2.4 0 1.5 1.1 2.6 2.6 2.6 1.6 0 2.6-1.1 2.6-2.9V3z"/></svg>',
  YouTube: '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M21.6 7.2c-.2-.9-.9-1.6-1.8-1.8C18.2 5 12 5 12 5s-6.2 0-7.8.4c-.9.2-1.6.9-1.8 1.8C2 8.8 2 12 2 12s0 3.2.4 4.8c.2.9.9 1.6 1.8 1.8C5.8 19 12 19 12 19s6.2 0 7.8-.4c.9-.2 1.6-.9 1.8-1.8.4-1.6.4-4.8.4-4.8s0-3.2-.4-4.8zM10 15.2V8.8l5.2 3.2z"/></svg>',
};
const redesIconos = (clase = 'redes-top') => `<div class="${clase}">${site.redes.map((r) => `<a href="${r.url}" target="_blank" rel="noopener" aria-label="${e(r.red)} ${e(r.usuario || '')}" title="${e(r.red)}">${ICONOS_RED[r.red] || e(r.red)}</a>`).join('')}</div>`;
const redesBanda = () => `<section class="siguenos" aria-label="Redes sociales">
  <div class="sig-h"><h2>Síguenos</h2><p>Noticias, highlights y entrevistas todos los días.</p></div>
  <div class="sig-redes">${site.redes.map((r) => `<a class="sig-${r.red.toLowerCase()}" href="${r.url}" target="_blank" rel="noopener">${ICONOS_RED[r.red] || ''}<span><b>${e(r.red)}</b><small>${e(r.usuario || '')}</small></span></a>`).join('')}</div>
</section>`;
// Barra de marcadores. En portada va debajo de las noticias principales; en las demás páginas, arriba.
const tickerHTML = () => {
  const items = juegosData.juegos
    .slice()
    .sort((a, b) => (a.estado === 'en-vivo' ? -1 : b.estado === 'en-vivo' ? 1 : b.fecha.localeCompare(a.fecha)))
    .slice(0, 12)
    .map((j) => marcador(j, true)).join('');
  return items ? `<div class="ticker" aria-label="Marcadores">
  <a class="ticker-tit" href="/juegos/">Juegos</a>
  <button class="tk-nav prev" aria-label="Marcadores anteriores">‹</button>
  <div class="ticker-row">${items}</div>
  <button class="tk-nav next" aria-label="Más marcadores">›</button>
</div>` : '';
};

// ---------- Layout ----------
function layout({ titulo, descripcion, contenido, ruta = '/', clase = '', imagenOg = '' }) {
  const t = titulo ? `${titulo} | ${site.nombre}` : `${site.nombre} · ${site.lema}`;
  const activo = (u) => (ruta.startsWith(u) ? ' class="on"' : '');
  return `<!doctype html>
<html lang="es-MX">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${e(t)}</title>
<meta name="description" content="${e(descripcion || site.descripcion)}">
<link rel="canonical" href="${site.url}${ruta}">
<meta property="og:title" content="${e(titulo || site.nombre)}">
<meta property="og:description" content="${e(descripcion || site.descripcion)}">
<meta property="og:type" content="website">
<meta property="og:url" content="${site.url}${ruta}">
<meta name="theme-color" content="#141416">
<link rel="alternate" type="application/rss+xml" title="${e(site.nombre)}" href="/feed.xml">
<link rel="icon" href="/assets/favicon.svg" type="image/svg+xml">
<link rel="icon" href="/assets/favicon.png" type="image/png" sizes="64x64">
<link rel="apple-touch-icon" href="/assets/apple-touch-icon.png">
<meta property="og:image" content="${imagenOg ? site.url + imagenOg : site.url + '/assets/apple-touch-icon.png'}">
<meta name="twitter:card" content="${imagenOg ? 'summary_large_image' : 'summary'}">
<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Barlow+Condensed:wght@600;700;800&family=Inter:wght@400;500;600;700&display=swap" rel="stylesheet">
<link rel="stylesheet" href="/assets/styles.css?v=${V_CSS}">
${ADS_ID ? `<meta name="google-adsense-account" content="${e(ADS_ID)}">` : ''}${adsEn(ruta) ? `\n<script async src="https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${e(ADS_ID)}" crossorigin="anonymous"></script>` : ''}
</head>
<body class="${clase}">
<a class="skip" href="#contenido">Saltar al contenido</a>
${ruta === '/' ? '' : tickerHTML()}
<header class="top">
  <div class="wrap top-in">
    <a class="logo" href="/" aria-label="${e(site.nombre)}, inicio"><img class="logo-img" src="/img/marca/logo-14-blanco.png" alt="14”" width="137" height="173"><span class="lt">NOTICIAS<small>BÁSQUETBOL</small></span></a>
    <button class="burger" aria-label="Menú" aria-expanded="false" aria-controls="menu">☰</button>
    <nav id="menu" class="menu">${site.menu.map((m) => (m.seccion ? megaMenu(m).replace('class="mm-btn"', `class="mm-btn${ruta.startsWith(m.url) ? ' on' : ''}"`) : `<a href="${m.url}"${activo(m.url)}>${e(m.titulo)}</a>`)).join('')}${site.cta ? `<a class="cta-top" href="${site.cta.url}">${e(site.cta.titulo)}</a>` : ''}${redesIconos()}</nav>
  </div>
</header>
<main id="contenido">
${contenido}
</main>
<footer class="pie">
  <div class="wrap">
    <div class="pie-top">
      <a class="logo" href="/"><img class="logo-img" src="/img/marca/logo-14-blanco.png" alt="14”" width="137" height="173"><span class="lt">NOTICIAS<small>BÁSQUETBOL</small></span></a>
      ${redesIconos('redes-top redes-pie')}
    </div>
    <div class="pie-cols">
      ${site.pie.map((c) => `<div><h4>${e(c.titulo)}</h4>${c.enlaces.map((l) => `<a href="${l.url}">${e(l.titulo)}</a>`).join('')}</div>`).join('')}
      <div><h4>Ligas</h4>${ligas.map((l) => `<a href="/ligas/${l.id}/">${e(l.nombre)}</a>`).join('')}</div>
    </div>
    <p class="legal"><strong>+18.</strong> Las apuestas son solo para mayores de edad. Juega con responsabilidad y solo en casas con permiso de la SEGOB. Los picks son opinión editorial, no garantizan resultados.</p>
    <p class="legal">© ${new Date().getFullYear()} ${e(site.nombre)}. ${e(site.lema)}.</p>
  </div>
</footer>
${ruta === '/' ? redirWP : ''}<script src="/assets/main.js?v=${V_JS}" defer></script>
</body>
</html>`;
}

const seccion = (titulo, cuerpo, mas) => `<section class="sec">
  <div class="sec-h"><h2>${titulo}</h2>${mas ? `<a class="mas" href="${mas}">Ver todo →</a>` : ''}</div>
  ${cuerpo}
</section>`;
const cabecera = (titulo, sub) => `<div class="cab"><div class="wrap"><h1>${titulo}</h1>${sub ? `<p>${sub}</p>` : ''}</div></div>`;

// ---------- Páginas ----------
fs.rmSync(DIST, { recursive: true, force: true });
fs.mkdirSync(DIST, { recursive: true });
fs.cpSync(path.join(ROOT, 'public'), DIST, { recursive: true });

const agencia = fs.existsSync(path.join(ROOT, 'data/agencia.json')) ? readJSON('data/agencia.json') : null;
const franja = (palabras, clase = '') => `<div class="franja ${clase}" aria-hidden="true"><div class="franja-in">${[0, 1].map(() => `<span>${palabras.map((w) => `${e(w)}<i>✦</i>`).join('')}</span>`).join('')}</div></div>`;
const bandaTrabajemos = () => `<section class="trabajemos">
  ${franja(['Trabajemos juntos', 'Trabajemos juntos', 'Trabajemos juntos', 'Trabajemos juntos'], 'franja-xl')}
  <div class="wrap trab-in">
    <p>¿Tienes un evento, una marca o un atleta? <b>Hagamos que pase.</b></p>
    <a class="btn" href="/servicios/#contacto">${e(agencia?.hero.cta || 'Cuéntanos tu proyecto')}</a>
  </div>
</section>`;

// Portada (estilo oscuro inspirado en NBA.com: carrusel, mosaico, datos grandes, galería)
const imgsDe = (n) => [...new Set([n.imagen, ...[...(n.html || '').matchAll(/<img[^>]+src="([^"]+)"/g)].map((m) => m[1])].filter(Boolean))];
const tipoNota = (n) => (/youtube-nocookie|class="embed"/.test(n.html) ? 'video' : imgsDe(n).length > 1 ? 'galeria' : 'nota');
const fondoNota = (n, img) => {
  const l = ligaById[n.liga];
  return img ? `style="--img:url('${e(img)}')"` : `style="--c:${l?.color || '#ff6b00'}"`;
};
{
  // Carrusel: las 3 notas más recientes. En el mismo día van primero principal, luego destacado, luego por hora (HH:MM) más reciente.
  const peso = (n) => (n.principal ? 2 : 0) + (n.destacado ? 1 : 0);
  const delDia = [...noticias].sort((a, b) => b.fecha.localeCompare(a.fecha) || peso(b) - peso(a) || String(b.hora || '').localeCompare(String(a.hora || ''))).slice(0, 3);
  // Slider principal: cambia cada día. Abre con las 3 notas del día y completa 5 con lo más nuevo:
  // primero LNBP (site.sliderLigas) si tiene notas de los 3 días previos a la nota más reciente; si no, las siguientes notas de cualquier liga.
  const LIGAS_SLIDER = site.sliderLigas || ['lnbp', 'lnbp-femenil'];
  const porFecha = [...noticias].sort((a, b) => b.fecha.localeCompare(a.fecha) || peso(b) - peso(a) || String(b.hora || '').localeCompare(String(a.hora || '')));
  const limite = porFecha.length ? new Date(Date.parse(`${porFecha[0].fecha}T00:00:00Z`) - 3 * 864e5).toISOString().slice(0, 10) : '';
  const lnbpNuevas = porFecha.filter((n) => LIGAS_SLIDER.includes(n.liga) && n.fecha >= limite);
  const slides = [...new Set([...delDia, ...lnbpNuevas, ...porFecha])].slice(0, 5);
  const enMosaico = [...noticias].slice(0, 8);
  const finales = juegosData.juegos.filter((j) => j.estado === 'final').sort((a, b) => b.fecha.localeCompare(a.fecha));
  const marcadorTop = finales.find((j) => /final/i.test(j.fase || '')) || finales[0];
  const tablaTop = posicionesData.tablas.find((t) => t.liga === 'lnbp') || posicionesData.tablas[0];
  const lideresTop = lideresData.categorias.filter((c) => c.liga === (lideresData.categorias[0]?.liga)).slice(0, 4);
  const dato = fs.existsSync(path.join(ROOT, 'data/dato.json')) ? readJSON('data/dato.json') : null;
  const conFotos = noticias.map((n) => ({ n, imgs: imgsDe(n) })).filter((x) => x.imgs.length).slice(0, 4);
  const aFondo = videosData.videos.find((v) => v.tipo === 'a-fondo');
  const picksHoy = picksData.picks.filter((p) => p.resultado === 'pendiente').slice(0, 3);
  const rec = recordPicks();

  const iconoTipo = { video: '▶', galeria: '▦', nota: '' };
  const tile = (n, clase) => {
    const img = imgsDe(n)[0];
    const l = ligaById[n.liga];
    const tipo = tipoNota(n);
    const f = [l?.seccion, n.liga, tipo === 'galeria' ? 'fotos' : '', tipo === 'video' ? 'videos' : ''].filter(Boolean).join(' ');
    return `<a class="tile ${clase}${img ? '' : ' sin-foto'}" href="${urlNota(n)}" data-f="${e(f)}" ${fondoNota(n, img)}>
      ${img ? '' : `<span class="tile-lg">${e(l?.nombre || n.categoria || '14S')}</span>`}
      ${iconoTipo[tipo] ? `<span class="tile-tipo" aria-hidden="true">${iconoTipo[tipo]}</span>` : ''}
      <span class="tile-cap">${l ? `<small>${e(l.nombre)}</small>` : ''}${e(n.titulo)}</span>
    </a>`;
  };
  // Patrón de 4 columnas: [grande 2x2 + 4 chicas] / [promo alta + grande 2x2 + 2 chicas]
  const promo = aFondo ? `<a class="tile t-tall promo" href="/podcast/" data-f="videos"><span class="promo-k">Podcast</span><span class="promo-t">A<br>FONDO</span><span class="promo-s">con Fer Vargas</span><span class="btn-ghost">Ver episodios ▸</span></a>` : '';
  const m = enMosaico;
  const mosaico = [
    m[0] && tile(m[0], 't-big'), ...m.slice(1, 5).map((n) => tile(n, 't-sm')),
    promo, m[7] && tile(m[7], 't-big'), ...m.slice(5, 7).map((n) => tile(n, 't-sm')),
  ].filter(Boolean).join('');

  const ligasMosaico = [...new Set(enMosaico.map((n) => n.liga).filter(Boolean))];
  const secciones = Object.entries(site.secciones || {});

  const contenido = `
<section class="carrusel" aria-roledescription="carrusel" aria-label="Noticias del día">
  ${slides.map((n, i) => {
    const img = imgsDe(n)[0];
    const l = ligaById[n.liga];
    return `<article class="slide${i ? '' : ' on'}${/^\/img\/portadas\//.test(img || '') ? ' slide-g' : ''}${n.titulo.length > 60 ? ' slide-largo' : ''}" ${fondoNota(n, img)} aria-hidden="${i ? 'true' : 'false'}">
      <div class="wrap slide-in">
        <div class="slide-txt">
          <p class="slide-k">${l ? `<span class="badge" style="--c:${l.color}">${e(l.nombre)}</span>` : ''}${n.categoria ? `<span>${e(n.categoria)}</span>` : ''}</p>
          <h2><a href="${urlNota(n)}">${e(n.titulo)}</a></h2>
          ${n.resumen ? `<p class="slide-r">${e(n.resumen)}</p>` : ''}
          <a class="btn" href="${urlNota(n)}">Leer nota</a>
        </div>
      </div>
    </article>`;
  }).join('')}
  ${slides.length > 1 ? `<div class="dots">${slides.map((_, i) => `<button class="dot${i ? '' : ' on'}" aria-label="Nota ${i + 1}"></button>`).join('')}</div>
  <button class="car-nav prev" aria-label="Anterior">‹</button><button class="car-nav next" aria-label="Siguiente">›</button>` : ''}
</section>

<div class="wrap">
  ${delDia.length ? seccion('Lo más reciente', `<div class="grid3">${delDia.map((n) => tarjetaNota(n)).join('')}</div>`, '/noticias/') : ''}
  ${redesBanda()}
</div>
${tickerHTML()}
<div class="wrap">
  <section class="sec">
    <div class="barra">
      <h2 class="tit">Noticias</h2>
      <div class="chips-check" data-mosaico="#mosaico">
        <button class="chip on" data-f="*">Todas</button>
        ${secciones.map(([id, s]) => `<button class="chip" data-f="${id}">${e(s.nombre)}</button>`).join('')}
        <button class="chip" data-f="fotos">Fotos</button>
        <button class="chip" data-f="videos">Videos</button>
      </div>
      <label class="sel"><span class="sr">Filtrar por liga</span><select data-mosaico="#mosaico"><option value="*">Todas las ligas</option>${ligasMosaico.map((id) => `<option value="${id}">${e(ligaById[id]?.nombre)}</option>`).join('')}</select></label>
    </div>
    <div class="mosaico" id="mosaico">${mosaico}</div>
    <p class="mas-wrap"><a class="mas" href="/noticias/">Todas las noticias →</a></p>
  </section>
  ${anuncio('portada', '/')}

  <div class="duo">
    <section class="sec panel">
      ${lideresTop.length ? `<div class="barra"><h2 class="tit">Líderes</h2><span class="pill">${e(lideresTop[0].categoria)}</span></div>
        <div class="lider-top"><span class="av-xl">${e(lideresTop[0].jugadores[0].nombre.split(' ').map((x) => x[0]).join('').slice(0, 2))}</span>
          <div><p class="lt-n">${e(lideresTop[0].jugadores[0].nombre)} / ${e(lideresTop[0].jugadores[0].equipo)}</p><p class="num-xl">${lideresTop[0].jugadores[0].valor}<span>${e(lideresTop[0].categoria)}<br>por juego</span></p></div></div>
        <ol class="lider-lista">${lideresTop[0].jugadores.slice(1, 3).map((j, i) => `<li><b>${i + 2}</b><span>${e(j.nombre)}</span><span>${j.valor} ${e(lideresTop[0].abrev)}</span></li>`).join('')}</ol>`
      : marcadorTop ? `<div class="barra"><h2 class="tit">Marcador destacado</h2><span class="pill">${e(ligaById[marcadorTop.liga]?.nombre || '')}</span></div>
        <div class="marcador-xl">
          <div class="mx-eq${marcadorTop.visita.puntos > marcadorTop.local.puntos ? ' gana' : ''}"><span class="mx-ab">${e(marcadorTop.visita.abrev)}</span><span class="mx-nm">${e(marcadorTop.visita.nombre)}</span><span class="num-xl">${marcadorTop.visita.puntos}</span></div>
          <div class="mx-vs">FINAL</div>
          <div class="mx-eq${marcadorTop.local.puntos > marcadorTop.visita.puntos ? ' gana' : ''}"><span class="mx-ab">${e(marcadorTop.local.abrev)}</span><span class="mx-nm">${e(marcadorTop.local.nombre)}</span><span class="num-xl">${marcadorTop.local.puntos}</span></div>
        </div>
        <p class="mx-pie">${e([marcadorTop.fase, marcadorTop.serie].filter(Boolean).join(' · '))} · ${fechaLarga(marcadorTop.fecha)}</p>` : ''}
    </section>
    <section class="sec panel">
      ${dato ? `<div class="barra"><h2 class="tit">El dato 14</h2></div>
        <div class="dato">
          <div class="dato-ico">${e(dato.sigla || '14')}</div>
          <div>
            <p class="dato-k">${e(dato.titulo || '')}</p>
            <p class="num-xxl">${e(dato.numero)}</p>
            <p class="dato-e">${e(dato.etiqueta)}</p>
            ${dato.numero2 ? `<p class="num-l">${e(dato.numero2)} <small>${e(dato.etiqueta2 || '')}</small></p>` : ''}
            ${dato.detalle ? `<p class="dato-d">${e(dato.detalle)}</p>` : ''}
            ${dato.url ? `<a class="mas" href="${e(dato.url)}">Leer más →</a>` : ''}
          </div>
        </div>` : ''}
    </section>
  </div>

  <div class="duo">
    <section class="sec">
      <div class="barra"><h2 class="tit">Temas populares</h2></div>
      <ol class="temas">${delDia.slice(0, 3).map((n, i) => `<li><span class="anillo" style="--p:${[82, 68, 54][i]}"><b>${String(i + 1).padStart(2, '0')}</b></span><div><a href="${urlNota(n)}">${e(n.titulo)}</a>${n.resumen ? `<p>${e(n.resumen)}</p>` : ''}</div></li>`).join('')}</ol>
    </section>
    <section class="sec">
      ${tablaTop ? `<div class="barra"><h2 class="tit">Posiciones</h2><span class="pill">${e(ligaById[tablaTop.liga]?.nombre || '')}</span></div><div class="pos-duo">${tablaPosiciones(tablaTop, 8)}</div>`
      : `<div class="barra"><h2 class="tit">Resultados</h2><a class="mas" href="/juegos/">Ver todos →</a></div>
        <div class="res-duo">${[finales.slice(0, 5), finales.slice(5, 10)].filter((x) => x.length).map((col, ci) => `<table class="res"><thead><tr><th class="izq">${ci === 0 ? 'Recientes' : 'Anteriores'}</th><th></th><th></th></tr></thead><tbody>${col.map((j) => `<tr><td class="izq"><span class="dotc" style="--c:${ligaById[j.liga]?.color}"></span>${e(j.visita.abrev)} @ ${e(j.local.abrev)}</td><td><b>${j.visita.puntos}-${j.local.puntos}</b></td><td class="g">${fechaCorta(j.fecha).replace(/ \d{4}$/, '')}</td></tr>`).join('')}</tbody></table>`).join('')}</div>`}
    </section>
  </div>

  ${anuncio('portada', '/')}
  ${conFotos.length ? `<section class="sec">
    <div class="barra"><h2 class="tit">Galería</h2></div>
    <div class="galeria">
      <div class="gal-tabs" role="tablist">${conFotos.map((x, i) => `<button class="gal-tab${i ? '' : ' on'}" data-i="${i}"><b>${x.imgs.length}</b><span>${e(x.n.titulo)}</span></button>`).join('')}</div>
      <div class="gal-vis">${conFotos.map((x, i) => `<div class="gal-set${i ? '' : ' on'}" data-i="${i}">${x.imgs.map((u, k) => `<img src="${e(u)}" alt="${e(x.n.titulo)}" loading="lazy" class="${k ? '' : 'on'}">`).join('')}<a class="gal-link" href="${urlNota(x.n)}">Ver nota</a></div>`).join('')}
        <button class="gal-nav prev" aria-label="Foto anterior">‹</button><button class="gal-nav next" aria-label="Foto siguiente">›</button></div>
      <aside class="gal-promo">
        <img src="/img/marca/logo-14-blanco.png" alt="" width="137" height="173">
        <p class="promo-t">SÍGUENOS</p>
        <div class="redes">${site.redes.map((r) => `<a href="${r.url}" target="_blank" rel="noopener">${e(r.red)}</a>`).join('')}</div>
      </aside>
    </div>
  </section>` : ''}

  ${picksData.picks.length ? seccion(DEMO ? 'Los picks de Fer Vargas <small class="tag-demo">DEMO</small>' : 'Los picks de Fer Vargas', `
    <div class="record${DEMO ? ' demo' : ''}"><div><b>${rec.ganado}-${rec.perdido}${rec.push ? '-' + rec.push : ''}</b><span>Récord${DEMO ? ' (ejemplo)' : ''}</span></div><div><b>${rec.pct}%</b><span>Acierto${DEMO ? ' (ejemplo)' : ''}</span></div><div><b>${rec.unidades >= 0 ? '+' : ''}${rec.unidades.toFixed(2)}</b><span>Unidades</span></div></div>
    <div class="picks">${picksHoy.map(pickCard).join('') || '<p>No hay picks para hoy.</p>'}</div>
    <p class="mayor18">+18 · Juega con responsabilidad</p>`, '/picks/') : ''}
</div>
${agencia ? bandaTrabajemos() : ''}`;
  escribir('/', layout({ contenido, ruta: '/', clase: 'home' }));
}

function pickCard(p) {
  const l = ligaById[p.liga];
  const res = { pendiente: 'Pendiente', ganado: 'Ganado', perdido: 'Perdido', push: 'Push' }[p.resultado] || p.resultado;
  return `<article class="pick ${p.resultado}${DEMO ? ' demo' : ''}">
    ${DEMO ? '<span class="cinta-demo">DEMO</span>' : ''}
    <header><span class="lg" style="--c:${l?.color}">${e(l?.nombre || '')}</span>${p.tipo ? `<span class="tipo">${e(p.tipo)}</span>` : ''}${p.fecha ? `<time>${fechaCorta(p.fecha)}</time>` : ''}<span class="res">${e(res)}</span></header>
    ${p.visita && p.local ? `<div class="pk-vs"><span class="pk-eq"><i>${e(p.visita)}</i></span><span class="pk-at">@</span><span class="pk-eq"><i>${e(p.local)}</i></span></div>` : ''}
    <h3>${e(p.partido)}</h3>
    <p class="pk-pick">${e(p.pick)}</p>
    <p class="pk-chips"><span>Momio <b>${e(p.momio)}</b></span><span>${p.unidades || 1} u</span></p>
    ${p.analisis ? `<p class="an">${e(p.analisis)}</p>` : ''}
  </article>`;
}

// Juegos
{
  const porFecha = groupBy([...juegosData.juegos].sort((a, b) => a.fecha.localeCompare(b.fecha) || (a.hora || '').localeCompare(b.hora || '')), (j) => j.fecha);
  const ligasConJuegos = [...new Set(juegosData.juegos.map((j) => j.liga))];
  const contenido = cabecera('Juegos', 'Marcadores y resultados de todas las ligas') + `<div class="wrap">
    ${chipsLigas(ligasConJuegos)}
    ${Object.entries(porFecha).map(([f, js]) => `<section class="sec filtrable"><div class="sec-h"><h2>${fechaLarga(f)}</h2></div><div class="scores">${js.map((j) => marcador(j)).join('')}</div></section>`).join('')}
  </div>`;
  escribir('/juegos/', layout({ titulo: 'Juegos', contenido, ruta: '/juegos/' }));
}

// Calendario
{
  const prox = juegosData.juegos.filter((j) => j.estado === 'programado').sort((a, b) => a.fecha.localeCompare(b.fecha) || (a.hora || '').localeCompare(b.hora || ''));
  const porFecha = groupBy(prox, (j) => j.fecha);
  const contenido = cabecera('Calendario', 'Próximos partidos') + `<div class="wrap">
    ${chipsLigas([...new Set(prox.map((j) => j.liga))])}
    ${Object.entries(porFecha).map(([f, js]) => `<section class="sec filtrable"><div class="sec-h"><h2>${fechaLarga(f)}</h2></div>
      <table class="cal"><tbody>${js.map((j) => `<tr data-liga="${j.liga}"><td class="hr">${e(j.hora || '')}</td><td>${badge(j.liga)}</td><td class="izq"><b>${e(j.visita.nombre)}</b> @ <b>${e(j.local.nombre)}</b>${j.fase ? `<small>${e(j.fase)}</small>` : ''}</td></tr>`).join('')}</tbody></table>
    </section>`).join('') || '<p>Sin partidos programados.</p>'}
  </div>`;
  escribir('/calendario/', layout({ titulo: 'Calendario', contenido, ruta: '/calendario/' }));
}

// Ver
{
  const tipos = [['*', 'Todo'], ['highlight', 'Highlights'], ['resumen', 'Resúmenes'], ['en-vivo', 'En vivo'], ['a-fondo', 'A Fondo'], ['retro', 'Retro 14s']];
  const contenido = cabecera('Ver', 'Highlights, resúmenes, transmisiones y entrevistas') + `<div class="wrap">
    <div class="chips" data-attr="tipo">${tipos.map(([k, t], i) => `<button class="chip${i ? '' : ' on'}" data-filtro="${k}">${t}</button>`).join('')}</div>
    <div class="grid4 filtrable">${videosData.videos.map(tarjetaVideo).join('')}</div>
  </div>`;
  escribir('/ver/', layout({ titulo: 'Ver', contenido, ruta: '/ver/' }));
}

// Noticias (índice + notas)
{
  const ligasConNotas = [...new Set(noticias.map((n) => n.liga).filter(Boolean))];
  const contenido = cabecera('Noticias', 'Lo último del deporte mexicano e internacional') + `<div class="wrap">
    ${chipsLigas(ligasConNotas)}
    ${anuncio('listado', '/noticias/')}
    <div class="grid3 filtrable">${noticias.map((n) => tarjetaNota(n).replace('<article class="card"', `<article class="card" data-liga="${e(n.liga || '')}"`)).join('')}</div>
  </div>`;
  escribir('/noticias/', layout({ titulo: 'Noticias', contenido, ruta: '/noticias/' }));

  for (const n of noticias) {
    const relacionadas = noticias.filter((x) => x !== n && x.liga === n.liga).slice(0, 3);
    const l = ligaById[n.liga];
    const contenido = `<article class="nota wrap">
      <header>
        <div class="meta">${badge(n.liga)}${n.categoria ? `<span class="cat">${e(n.categoria)}</span>` : ''}${n.ejemplo ? '<span class="ej">Ejemplo</span>' : ''}</div>
        <h1>${e(n.titulo)}</h1>
        ${n.resumen ? `<p class="bajada">${e(n.resumen)}</p>` : ''}
        <p class="firma">${e(n.autor || 'Redacción 14 Segundos')} · <time datetime="${n.fecha}">${fechaLarga(n.fecha)}</time>${n.fuente ? ` · Fuente: ${e(n.fuente)}` : ''}</p>
      </header>
      ${n.imagen ? `<figure class="portada"><img src="${e(n.imagen)}" alt="${e(n.pie_imagen || '')}">${n.pie_imagen ? `<figcaption>${e(n.pie_imagen)}</figcaption>` : ''}</figure>` : `<div class="ph portada" style="--c:${l?.color || '#ff6b00'}"><span>${e(l?.nombre || n.categoria || '14 Segundos')}</span></div>`}
      <div class="cuerpo">${(() => { const partes = n.html.split('</p>'); const ad = anuncio('nota', urlNota(n)); return ad && partes.length > 5 ? partes.slice(0, 3).join('</p>') + '</p>' + ad + partes.slice(3).join('</p>') : n.html; })()}</div>
      ${anuncio('nota', urlNota(n))}
      <div class="compartir">Compartir:
        <a target="_blank" rel="noopener" href="https://wa.me/?text=${encodeURIComponent(n.titulo + ' ' + site.url + urlNota(n))}">WhatsApp</a>
        <a target="_blank" rel="noopener" href="https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(site.url + urlNota(n))}">Facebook</a>
        <a target="_blank" rel="noopener" href="https://x.com/intent/post?text=${encodeURIComponent(n.titulo)}&url=${encodeURIComponent(site.url + urlNota(n))}">X</a>
      </div>
    </article>
    ${relacionadas.length ? `<div class="wrap">${seccion('Relacionadas', `<div class="grid3">${relacionadas.map((x) => tarjetaNota(x)).join('')}</div>`)}</div>` : ''}`;
    const social = `/img/portadas/${n.slug}-social.png`;
    // foto propia (local, no portada generada) → esa misma foto en redes; si no, la portada social con titular
    const fotoPropia = n.imagen && n.imagen.startsWith('/') && !n.imagen.startsWith('/img/portadas/');
    const haySocial = fs.existsSync(path.join(ROOT, 'public', social));
    // imagen ilustrativa de IA (/img/ia/) → en redes se prefiere la portada social con titular, si existe
    const esIA = fotoPropia && n.imagen.startsWith('/img/ia/');
    const og = fotoPropia && !(esIA && haySocial) ? n.imagen : (haySocial ? social : '');
    escribir(urlNota(n), layout({ titulo: n.titulo, descripcion: n.resumen, contenido, ruta: urlNota(n), imagenOg: og }));
  }
}

// Estadísticas
{
  const porLiga = groupBy(lideresData.categorias, (c) => c.liga);
  const contenido = cabecera('Estadísticas', 'Líderes, rachas y comparativas: quién está caliente') + `<div class="wrap">
    ${Object.entries(porLiga).map(([lg, cs]) => seccion(`Líderes ${e(ligaById[lg]?.nombre || lg)}`, `<div class="lideres">${cs.map(bloqueLideres).join('')}</div>`, `/ligas/${lg}/`)).join('') || '<p class="vacio">Muy pronto: líderes estadísticos con datos oficiales de cada liga.</p>'}
  </div>`;
  escribir('/estadisticas/', layout({ titulo: 'Estadísticas', contenido, ruta: '/estadisticas/' }));
}

// Posiciones
{
  const contenido = cabecera('Posiciones', 'Tablas de cada liga') + `<div class="wrap">
    ${posicionesData.tablas.map((t) => seccion(`${e(ligaById[t.liga]?.nombre || t.liga)} <small>${e(t.temporada || '')}</small>`, `<div class="tablas">${tablaPosiciones(t)}</div>`, `/ligas/${t.liga}/`)).join('') || '<p class="vacio">Muy pronto: tablas de posiciones con datos oficiales de cada liga.</p>'}
  </div>`;
  escribir('/posiciones/', layout({ titulo: 'Posiciones', contenido, ruta: '/posiciones/' }));
}

// Portadas por sección (hoy solo /basquetbol/)
for (const [id, sec] of Object.entries(site.secciones || {})) {
  const ls = ligas.filter((l) => l.seccion === id);
  const ids = new Set(ls.map((l) => l.id));
  const ns = noticias.filter((n) => ids.has(n.liga));
  const js = juegosData.juegos.filter((j) => ids.has(j.liga));
  const finales = js.filter((j) => j.estado !== 'programado').sort((a, b) => b.fecha.localeCompare(a.fecha)).slice(0, 8);
  const prox = js.filter((j) => j.estado === 'programado').sort((a, b) => a.fecha.localeCompare(b.fecha));
  const tablas = posicionesData.tablas.filter((t) => ids.has(t.liga));
  const lid = lideresData.categorias.filter((c) => ids.has(c.liga));
  const grupos = (sec.grupos || []).map((g) => [g, ls.filter((l) => l.grupo === g)]).filter(([, x]) => x.length);
  const principal = ns.find((n) => n.destacado) || ns[0];
  const vacio = (t) => `<p class="vacio">${t}</p>`;
  const contenido = cabecera(e(sec.nombre), `Noticias, resultados, calendario y posiciones de ${e(sec.nombre.toLowerCase())}`) + `<div class="wrap">
    <nav class="subnav">${['resultados', 'calendario', 'noticias', 'posiciones', 'estadisticas', 'ligas'].map((a) => `<a href="#${a}">${{ resultados: 'Resultados', calendario: 'Calendario', noticias: 'Noticias', posiciones: 'Posiciones', estadisticas: 'Estadísticas', ligas: 'Ligas' }[a]}</a>`).join('')}</nav>
    ${principal ? `<div class="hero-main sec">${tarjetaNota(principal, true)}</div>` : ''}
    <div class="dos">
      <div>
        <div id="noticias">${seccion('Noticias', ns.length ? `<div class="lista">${ns.filter((n) => n !== principal).slice(0, 8).map((n) => tarjetaNota(n)).join('') || ''}</div>` : vacio('Muy pronto: noticias de esta sección.'), '/noticias/')}</div>
      </div>
      <aside>
        <div id="resultados">${seccion('Resultados', finales.length ? `<div class="scores col">${finales.map((j) => marcador(j)).join('')}</div>` : vacio('Sin resultados recientes.'), '/juegos/')}</div>
      </aside>
    </div>
    <div id="calendario">${seccion('Calendario', prox.length ? `<table class="cal"><tbody>${prox.map((j) => `<tr><td class="hr">${e(j.hora || '')}</td><td>${badge(j.liga)}</td><td class="izq"><b>${e(j.visita.nombre)}</b> @ <b>${e(j.local.nombre)}</b><small>${fechaLarga(j.fecha)}${j.fase ? ' · ' + e(j.fase) : ''}</small></td></tr>`).join('')}</tbody></table>` : vacio('Sin partidos programados por ahora.'), '/calendario/')}</div>
    <div id="posiciones">${seccion('Posiciones', tablas.length ? tablas.map((t) => `<h3 class="sub">${e(ligaById[t.liga]?.nombre)}</h3><div class="tablas">${tablaPosiciones(t)}</div>`).join('') : vacio('Muy pronto: tablas con datos oficiales.'), '/posiciones/')}</div>
    <div id="estadisticas">${seccion('Estadísticas', lid.length ? `<div class="lideres">${lid.map(bloqueLideres).join('')}</div>` : vacio('Muy pronto: líderes estadísticos con datos oficiales.'), '/estadisticas/')}</div>
    <div id="ligas">${seccion('Ligas', grupos.map(([g, xs]) => `<h3 class="sub">${e(g)}</h3><div class="ligas">${xs.map((l) => `<a class="liga" href="/ligas/${l.id}/" style="--c:${l.color}"><b>${e(l.nombre)}</b><span>${e(l.nombreLargo)}</span></a>`).join('')}</div>`).join(''))}</div>
  </div>`;
  escribir(`/${id}/`, layout({ titulo: sec.nombre, descripcion: `${sec.nombre}: noticias, resultados y posiciones.`, contenido, ruta: `/${id}/` }));
}

// Ligas (índice + cada liga)
{
  const porDeporte = groupBy(ligas, (l) => l.deporte);
  const contenido = cabecera('Ligas', 'Todas las competencias que cubrimos') + `<div class="wrap">
    ${Object.entries(porDeporte).map(([d, ls]) => seccion(e(d), `<div class="ligas">${ls.map((l) => `<a class="liga" href="/ligas/${l.id}/" style="--c:${l.color}"><b>${e(l.nombre)}</b><span>${e(l.nombreLargo)}</span></a>`).join('')}</div>`)).join('')}
  </div>`;
  escribir('/ligas/', layout({ titulo: 'Ligas', contenido, ruta: '/ligas/' }));

  for (const l of ligas) {
    const ns = noticias.filter((n) => n.liga === l.id);
    const js = juegosData.juegos.filter((j) => j.liga === l.id);
    const tabla = posicionesData.tablas.find((t) => t.liga === l.id);
    const lid = lideresData.categorias.filter((c) => c.liga === l.id);
    const vs = videosData.videos.filter((v) => v.liga === l.id);
    const vacio = !ns.length && !js.length && !tabla && !lid.length && !vs.length;
    const contenido = `<div class="cab liga-cab" style="--c:${l.color}"><div class="wrap"><p class="dep">${e(l.deporte)}</p><h1>${e(l.nombre)}</h1><p>${e(l.nombreLargo)}</p>${l.nota ? `<p class="dep">${e(l.nota)}</p>` : ''}</div></div>
    <div class="wrap">
      ${js.length ? seccion('Juegos', `<div class="scores">${js.map((j) => marcador(j)).join('')}</div>`, '/juegos/') : ''}
      <div class="dos">
        <div>${ns.length ? seccion('Noticias', `<div class="lista">${ns.slice(0, 8).map((n) => tarjetaNota(n)).join('')}</div>`) : ''}
             ${vs.length ? seccion('Videos', `<div class="grid2">${vs.map(tarjetaVideo).join('')}</div>`, '/ver/') : ''}</div>
        <aside>${tabla ? seccion('Posiciones', tablaPosiciones(tabla)) : ''}
               ${lid.length ? seccion('Líderes', `<div class="lideres">${lid.map(bloqueLideres).join('')}</div>`) : ''}</aside>
      </div>
      ${l.equipos?.length ? seccion('Equipos', `<div class="equipos">${l.equipos.map((x) => `<div class="equipo"><span class="av">${e(x.split(' ').filter((w) => w.length > 2).map((w) => w[0]).join('').slice(0, 2))}</span>${e(x)}</div>`).join('')}</div>`) : ''}
      ${vacio && !l.equipos?.length ? '<p class="vacio">Muy pronto: noticias, resultados y estadísticas de esta liga.</p>' : ''}
      ${!l.picks ? '' : `<p class="nota-picks">Consulta los <a href="/picks/">picks de ${e(l.nombre)}</a>.</p>`}
    </div>`;
    escribir(`/ligas/${l.id}/`, layout({ titulo: l.nombreLargo, contenido, ruta: `/ligas/${l.id}/` }));
  }
}

// Jugadores
{
  const jugadores = new Map();
  for (const c of lideresData.categorias) for (const j of c.jugadores) {
    const k = j.nombre + '|' + c.liga;
    if (!jugadores.has(k)) jugadores.set(k, { ...j, liga: c.liga, stats: [] });
    jugadores.get(k).stats.push(`${j.valor} ${c.abrev}`);
  }
  const contenido = cabecera('Jugadores', 'Fichas y números de los protagonistas') + `<div class="wrap">
    ${jugadores.size ? '<div class="buscador"><input type="search" placeholder="Buscar jugador o equipo…" aria-label="Buscar jugador" data-buscar=".jug"></div>' : ''}
    <div class="jugadores">${[...jugadores.values()].map((j) => `<div class="jug"><div class="av">${e(j.nombre.split(' ').map((x) => x[0]).join('').slice(0, 2))}</div><div><b>${e(j.nombre)}</b><span>${e(j.equipo)} · ${e(ligaById[j.liga]?.nombre || '')}</span><small>${e(j.stats.join(' · '))}</small></div></div>`).join('')}</div>
    <p class="vacio">Las fichas completas se generarán con los datos de la app de anotación y de las ligas.</p>
  </div>`;
  escribir('/jugadores/', layout({ titulo: 'Jugadores', contenido, ruta: '/jugadores/' }));
}

// Picks
{
  const rec = recordPicks();
  const pend = picksData.picks.filter((p) => p.resultado === 'pendiente');
  const hist = picksData.picks.filter((p) => p.resultado !== 'pendiente');
  const permitidas = ligas.filter((l) => l.picks).map((l) => l.nombre).join(', ');
  const contenido = cabecera('Los picks de Fer Vargas', 'Análisis y pronósticos de Fer Vargas, con registro público de resultados') + `<div class="wrap">
    ${DEMO ? '<div class="aviso-demo"><b>DEMO</b> Así se verá la sección de Los picks de Fer Vargas. Todos los picks, momios y resultados de esta página son <b>ejemplos</b>: no son recomendaciones ni un récord real.</div>' : ''}
    <div class="aviso18"><b>+18</b> Contenido solo para mayores de edad. Los picks son opinión editorial y no garantizan resultados. Apuesta con responsabilidad y solo en casas con permiso de la SEGOB.</div>
    ${!picksData.picks.length ? '<p class="vacio">Muy pronto: picks de NBA y G League con su registro público de resultados.</p>' : `<div class="record grande${DEMO ? ' demo' : ''}"><div><b>${rec.ganado}-${rec.perdido}${rec.push ? '-' + rec.push : ''}</b><span>Récord${DEMO ? ' (ejemplo)' : ''}</span></div><div><b>${rec.pct}%</b><span>Acierto${DEMO ? ' (ejemplo)' : ''}</span></div><div><b>${rec.unidades >= 0 ? '+' : ''}${rec.unidades.toFixed(2)}</b><span>Unidades${DEMO ? ' (ejemplo)' : ''}</span></div></div>
    ${seccion(DEMO ? 'Picks de hoy <small class="tag-demo">DEMO</small>' : 'Picks de hoy', `<div class="picks">${pend.map(pickCard).join('') || '<p>No hay picks pendientes.</p>'}</div>`)}
    ${seccion(DEMO ? 'Historial <small class="tag-demo">DEMO</small>' : 'Historial', `<table class="hist"><thead><tr><th>Fecha</th><th>Liga</th><th class="izq">Partido</th><th class="izq">Pick</th><th>Momio</th><th>Resultado</th></tr></thead><tbody>${hist.map((p) => `<tr class="${p.resultado}"><td>${p.fecha ? fechaCorta(p.fecha) : (DEMO ? 'Demo' : '')}</td><td>${e(ligaById[p.liga]?.nombre || '')}</td><td class="izq">${e(p.partido)}</td><td class="izq">${e(p.pick)}</td><td>${e(p.momio)}</td><td class="res">${e(p.resultado)}</td></tr>`).join('')}</tbody></table>`)}`}
    <section class="sec" id="reglas"><div class="sec-h"><h2>Cómo trabajamos</h2></div>
      <ul class="reglas">
        <li>Publicamos picks solo de: <b>${e(permitidas)}</b>. No publicamos picks de ligas donde tenemos relación directa con la competencia.</li>
        <li>Registramos todos los resultados, ganados y perdidos. El récord no se edita.</li>
        <li>Cada pick lo revisa y aprueba una persona del equipo antes de publicarse.</li>
        <li>Nunca hablamos de "picks seguros" ni de ganancias garantizadas.</li>
        <li>Si algún contenido es patrocinado por una casa de apuestas, se indica claramente.</li>
      </ul>
    </section>
  </div>`;
  escribir('/picks/', layout({ titulo: 'Los picks de Fer Vargas', descripcion: 'Los picks de Fer Vargas para NBA y G League, con registro público de resultados.', contenido, ruta: '/picks/' }));
}

// A Fondo / Podcast
{
  const vs = videosData.videos.filter((v) => v.tipo === 'a-fondo' || v.tipo === 'retro');
  const contenido = cabecera('A Fondo', 'Podcast y entrevistas de 14 Segundos con Fer Vargas') + `<div class="wrap">
    <div class="grid2 podcast">${vs.map((v) => (v.youtube ? embedYoutube(v.youtube) : tarjetaVideo(v))).join('')}</div>
    <p class="vacio"><a href="https://www.youtube.com/@14segundossports" target="_blank" rel="noopener">Ver todos los episodios en YouTube →</a></p>
  </div>`;
  escribir('/podcast/', layout({ titulo: 'A Fondo · Podcast', contenido, ruta: '/podcast/' }));
}

// Agencia (/servicios/): esencia PDL 360 — hero grande, franja en movimiento, universo de marcas,
// servicios desplegables con "+", partners, historias en tarjetas verticales y CTA "Trabajemos juntos"
if (agencia) {
  const a = agencia;
  const contenido = `
<section class="ag-hero">
  <div class="wrap ag-hero-in">
    <p class="ag-k">${e(a.hero.kicker)}</p>
    <h1>${e(a.hero.titulo)}</h1>
    <p class="ag-lead">${e(a.hero.lead)}</p>
    <div class="ag-ctas"><a class="btn" href="#contacto">${e(a.hero.cta)}</a><a class="btn-ghost" href="#servicios">Ver servicios</a></div>
  </div>
</section>
${franja(a.franja)}
<div class="wrap">
  <section class="sec ag-sec">
    <p class="ag-eyebrow">Universo 14 Segundos</p>
    <h2 class="ag-h">Medio, liga, eventos y formación en un mismo equipo</h2>
    <div class="universo">${a.universo.map((u) => `<a class="uni" href="${e(u.url)}">
      <span class="uni-logo">${u.logo ? `<img src="${e(u.logo)}" alt="">` : e(u.sigla)}</span>
      <b>${e(u.nombre)}</b><span>${e(u.desc)}</span><i class="mas-ico" aria-hidden="true">+</i></a>`).join('')}</div>
  </section>

  <section class="sec ag-sec" id="servicios">
    <p class="ag-eyebrow">Servicios</p>
    <h2 class="ag-h">Lo que hacemos</h2>
    <div class="acordeon">${a.servicios.map((x, i) => `<details${i ? '' : ' open'}><summary><span class="ac-n">${String(i + 1).padStart(2, '0')}</span><span class="ac-t">${e(x.titulo)}</span><i class="mas-ico" aria-hidden="true">+</i></summary><p>${e(x.texto)}</p></details>`).join('')}</div>
  </section>
</div>

${a.partners?.length ? `<section class="ag-partners">
  <div class="wrap"><p class="ag-eyebrow">Partners</p></div>
  <div class="logos-franja"><div class="logos-in">${[0, 1].map(() => a.partners.map((u) => `<img src="${e(u)}" alt="Partner" loading="lazy">`).join('')).join('')}</div></div>
</section>` : ''}

<div class="wrap">
  <section class="sec ag-sec">
    <p class="ag-eyebrow">Algunas de nuestras historias</p>
    <h2 class="ag-h">Proyectos</h2>
    <div class="historias">${a.historias.map((h, i) => `<a class="historia" href="${e(h.url)}" ${h.imagen ? `style="--img:url('${e(h.imagen)}')"` : ''}>
      <span class="h-n">${String(i + 1).padStart(2, '0')}</span><span class="h-t">${e(h.titulo)}</span><i class="mas-ico" aria-hidden="true">+</i></a>`).join('')}</div>
  </section>

  <section class="sec ag-sec contacto" id="contacto">
    <p class="ag-eyebrow">Contáctanos</p>
    <h2 class="ag-h">Cuéntanos tu historia</h2>
    <p class="ag-lead">Coberturas, eventos, patrocinios, representación o producción: escríbenos por nuestras redes y te respondemos.</p>
    <div class="redes grandes">${site.redes.map((r) => `<a href="${r.url}" target="_blank" rel="noopener">${e(r.red)}</a>`).join('')}</div>
  </section>
</div>
${bandaTrabajemos()}`;
  escribir('/servicios/', layout({ titulo: 'Servicios · Agencia', descripcion: 'Marketing deportivo, eventos, producción audiovisual, representación y consultoría.', contenido, ruta: '/servicios/', clase: 'agencia' }));
}

// Páginas institucionales
for (const p of paginas) {
  const contenido = cabecera(e(p.titulo), p.resumen ? e(p.resumen) : '') + `<div class="wrap"><div class="cuerpo pagina">${p.html}</div></div>`;
  escribir(`/${p.slug}/`, layout({ titulo: p.titulo, descripcion: p.resumen, contenido, ruta: `/${p.slug}/` }));
}

// 404
fs.writeFileSync(path.join(DIST, '404.html'), conBase(layout({ titulo: 'Página no encontrada', contenido: cabecera('Esta jugada no existe', 'La página que buscas no está. <a href="/">Volver al inicio</a>'), ruta: '/404' })));
fs.writeFileSync(path.join(DIST, '.nojekyll'), '');

// Feed RSS + JSON (para automatizar redes: fb-autopost, tiktok-autopilot)
{
  const items = noticias.slice(0, 30);
  const rss = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0"><channel>
<title>${e(site.nombre)}</title><link>${site.url}</link><description>${e(site.descripcion)}</description><language>es-MX</language>
${items.map((n) => `<item><title>${e(n.titulo)}</title><link>${site.url}${urlNota(n)}</link><guid>${site.url}${urlNota(n)}</guid><pubDate>${new Date(n.fecha + 'T12:00:00-06:00').toUTCString()}</pubDate><description>${e(n.resumen || '')}</description>${n.liga ? `<category>${e(ligaById[n.liga]?.nombre)}</category>` : ''}</item>`).join('\n')}
</channel></rss>`;
  fs.writeFileSync(path.join(DIST, 'feed.xml'), rss);
  fs.mkdirSync(path.join(DIST, 'api'), { recursive: true });
  fs.writeFileSync(path.join(DIST, 'api', 'noticias.json'), JSON.stringify(items.map((n) => ({
    titulo: n.titulo, url: site.url + urlNota(n), fecha: n.fecha, liga: n.liga, ligaNombre: ligaById[n.liga]?.nombre || null,
    resumen: n.resumen || '', imagen: n.imagen ? new URL(n.imagen, site.url).href : null, ejemplo: !!n.ejemplo,
  })), null, 2));
  fs.writeFileSync(path.join(DIST, 'api', 'juegos.json'), JSON.stringify(juegosData.juegos, null, 2));
}

// ads.txt (AdSense) y CNAME (dominio propio)
if (ADS_ID) fs.writeFileSync(path.join(DIST, 'ads.txt'), `google.com, ${ADS_ID.replace('ca-', '')}, DIRECT, f08c47fec0942fa0\n`);
if (site.dominio) fs.writeFileSync(path.join(DIST, 'CNAME'), site.dominio.trim() + '\n');
if (!ADS_ID) avisos.push('AdSense sin configurar (site.config.json → adsense.cliente)');

// Sitemap y robots
{
  const rutas = ['/', '/juegos/', '/calendario/', '/ver/', '/noticias/', '/estadisticas/', '/posiciones/', '/ligas/', '/jugadores/', '/picks/', '/podcast/',
    ...ligas.map((l) => `/ligas/${l.id}/`), ...noticias.map(urlNota), ...paginas.map((p) => `/${p.slug}/`), ...(agencia ? ['/servicios/'] : []), ...Object.keys(site.secciones || {}).map((x) => `/${x}/`)];
  fs.writeFileSync(path.join(DIST, 'sitemap.xml'), `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${rutas.map((r) => `<url><loc>${site.url}${r}</loc></url>`).join('\n')}\n</urlset>`);
  fs.writeFileSync(path.join(DIST, 'robots.txt'), `User-agent: *\nAllow: /\nSitemap: ${site.url}/sitemap.xml\n`);
}

const total = (dir) => fs.readdirSync(dir, { withFileTypes: true }).reduce((n, d) => n + (d.isDirectory() ? total(path.join(dir, d.name)) : d.name.endsWith('.html') ? 1 : 0), 0);
console.log(`✔ Sitio generado en dist/ (${total(DIST)} páginas, ${noticias.length} notas)`);
if (avisos.length) console.log('Avisos:\n' + avisos.map((x) => '  · ' + x).join('\n'));
