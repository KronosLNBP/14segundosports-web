# 14 Segundos Sports — instrucciones para Claude

Sitio de noticias de **básquetbol** (estructura inspirada en NBA.com) para 14segundosports.com.mx. Desde dic 2026 el sitio es solo básquetbol: NBA, G League, LNBP y demás ligas populares. Lo de voleibol y fútbol americano quedó en `archivo/` (no se publica).
Generador estático propio, **sin dependencias**: solo Node 18+. No agregues paquetes npm sin que lo pidan.

## Comandos
- `node scripts/build.mjs` → genera `dist/`. Si falla, no se publica: corrige el error que imprime.
- `node scripts/serve.mjs` → revisa en http://localhost:4321

## Dónde está cada cosa
| Qué | Archivo |
|---|---|
| Notas | `content/noticias/AAAA-MM-DD-slug.md` |
| Páginas (Nosotros, Servicios, CEO…) | `content/paginas/slug.md` |
| Menú, pie, redes | `site.config.json` |
| Ligas (nombre, color, si permite picks, sección y grupo del menú) | `data/ligas.json` (la LNBP Femenil es su propia liga: `lnbp-femenil`; el 3x3 va con `liga: 3x3`) |
| Menú desplegable por deporte | `site.config.json` → `menu[].seccion` y `secciones` (grupos/columnas) |
| Marcadores y calendario | `data/juegos.json` |
| Tablas de posiciones | `data/posiciones.json` |
| Líderes estadísticos | `data/lideres.json` |
| Picks | `data/picks.json` |
| Videos (highlights, A Fondo, retro) | `data/videos.json` |
| Plantillas HTML | `scripts/build.mjs` |
| Estilos y marca | `public/assets/styles.css` (variables en `:root`; el tema claro va al final del archivo y manda sobre el oscuro) |
| Bloque "El dato 14" de portada | `data/dato.json` (solo datos verificados) |

## Formato de una nota
```markdown
---
titulo: Astros de Jalisco toman ventaja de 2-0 sobre Mineros
fecha: 2026-11-11
liga: lnbp            # id de data/ligas.json, o null
resumen: Una o dos líneas para portada y redes.
autor: Redacción 14 Segundos
categoria: Movimientos   # opcional (p. ej. "Negocio del deporte")
destacado: true          # opcional: prioridad para el carrusel (3 más recientes del día)
hora: "08:30"            # opcional: ordena notas del mismo día
principal: true          # opcional: fuerza la nota como portada principal (usar en una sola)
imagen: /img/2026/astros.jpg   # opcional, imágenes en public/img/
borrador: true           # opcional: no se publica
---
Texto en Markdown. Embeds en su propia línea: {{youtube ID}}  {{tiktok URL}}
Tablas (box score):  | Equipo | P1 | P2 | ... |  seguida de  |---|---|
```
Campos extra: `fuente:` (p. ej. "Prensa Dorados" cuando es un comunicado), `wp_id:` (id de la nota en el WordPress viejo, para redirigir enlaces antiguos).

## Portadas de notas (sin fotos de terceros)
- No usar fotos de NBA, agencias (Getty, AP, Reuters) ni de redes sin licencia. Tampoco fotos de jugadores bajadas de internet.
- Para cada nota se genera una portada gráfica propia: agregar la entrada en `data/portadas.json` (tipos `vs`, `dato`, `texto`) y correr `python3 scripts/portadas.py` (requiere Pillow). Sale en `public/img/portadas/<slug>.png` (1200x675, sirve también para redes) y en la nota se pone `imagen: /img/portadas/<slug>.png`.
- Fotos de banco libres (Pexels): solo tomas genéricas sin caras reconocibles (balón, aro, arena, ciudad), para que no parezca que el modelo es el jugador de la nota. Se usan con `imagen: https://images.pexels.com/photos/ID/pexels-photo-ID.jpeg?auto=compress&cs=tinysrgb&w=1260&h=709&fit=crop` y `pie_imagen: "Foto ilustrativa: Pexels"`. Para redes y vista previa se sigue usando la portada generada (`<slug>-social.png`). Pendiente: descargarlas a `public/img/` antes de cambiar el dominio.
- Imágenes ilustrativas con IA (Gemini): solo escenas genéricas (balón, aro, arena, vestidor, manos), sin caras, texto, números ni logos; nunca representan a un jugador real. Van en `public/img/ia/<slug>.jpg` (1200x675) con `pie_imagen: "Imagen ilustrativa generada con IA"`. En redes se sigue usando `<slug>-social.png` si existe.
- Fotos propias (de partidos que cubre 14 Segundos o frames de video propio) van en `public/img/AAAA/` y se usan igual con `imagen:`.

## Diseño (tema claro estilo periódico: fondo blanco, cabeceras en pestaña negra, acentos naranja; tipografía Poppins en todo el sitio)
El sitio se llama **14” Noticias**. Portada: lo primero que se ve son las noticias → **slider principal, que cambia cada día** (5 notas: abre con las 3 del día y completa con notas de LNBP de los últimos 3 días, si hay, o con las siguientes más recientes de cualquier liga; las ligas con prioridad se cambian con `site.config.json` → `sliderLigas`). No debe quedarse con notas viejas → franja **Lo más reciente** con las 3 notas del día (dentro del mismo día manda `principal`, luego `destacado`, luego `hora: "HH:MM"`) → banda **Síguenos** (redes de `site.config.json`) → ticker de marcadores con flechas (en las demás páginas va arriba del menú) → mosaico de noticias con filtros (deporte, fotos, videos, liga) y bloque promo del podcast → Marcador destacado (o Líderes si hay datos) + El dato 14 → Temas populares + Posiciones (o Resultados) → Galería con fotos de las notas. El mosaico usa las 8 notas más recientes; las notas con varias fotos aparecen en la galería.

## Menú de básquetbol
Básquetbol abre un menú desplegable (estilo ESPN) con accesos (Portada, Resultados, Calendario, Posiciones, Estadísticas, Ligas) y las ligas agrupadas por `grupo` (México/Internacional). Su portada está en `/basquetbol/`. Para agregar una liga basta con añadirla en `data/ligas.json` con `seccion: "basquetbol"` y `grupo`. (El sistema soporta más secciones en `site.config.json` → `secciones`, por si algún día vuelve otro deporte.)

## Publicidad (Google AdSense)
- Todo se activa desde `site.config.json` → `adsense.cliente` (ID `ca-pub-…`). Con eso se inserta el código de AdSense, la meta `google-adsense-account` y se genera `ads.txt`.
- Bloques manuales opcionales en `adsense.bloques` (portada, nota, listado); si están vacíos se usan Anuncios automáticos desde el panel de AdSense.
- `adsense.excluir`: rutas sin anuncios (por defecto `/picks/`, porque el contenido de apuestas tiene publicidad restringida en Google).
- `ads.txt` solo es válido en la raíz de un dominio propio: poner `dominio` en `site.config.json` (genera `CNAME`) y apuntar el DNS a GitHub Pages.
- Páginas legales: `/privacidad/` (incluye cookies y aviso de anuncios de terceros) y `/terminos/`. Si se agregan servicios (analítica, formularios), actualizar el aviso.

## Hosting
GitHub Pages con GitHub Actions (`.github/workflows/pages.yml`): cada push a `main` construye y publica. Los PR solo corren la revisión del build (`build.yml`).
En Settings → Pages → Source: "GitHub Actions". Sin dominio propio, el build usa `BASE_PATH` (/nombre-repo) automáticamente; no escribas rutas con el nombre del repo a mano, usa siempre rutas que empiecen con `/`.

## Workflow de publicación
1. Cada cambio de contenido va en una **rama nueva** (`nota/slug`, `datos/fecha`, `picks/fecha`) y un **Pull Request**.
2. Corre el build antes de subir (y `node scripts/serve.mjs` para revisar). Una persona revisa el PR.
3. Al hacer merge a `main`, se publica solo en el sitio.
4. Cambios de diseño o código: también por PR, con capturas de escritorio y móvil.

## Reglas editoriales (obligatorias)
- **Picks:** solo en ligas con `"picks": true` en `data/ligas.json` (NBA, G League). **Nunca LNBP**: Fer Vargas es directivo de la liga. El build falla si se intenta.
- **Modo demo:** `data/picks.json` → `"demo": true` muestra la sección como ejemplo (cinta DEMO, récord "(ejemplo)"). Para lanzar picks reales: borrar los ejemplos y poner `"demo": false`.
- Los picks **nunca se publican sin aprobación humana**. Registrar todos los resultados (ganados y perdidos); no editar resultados pasados.
- Nada de "pick seguro", "ganancia garantizada" ni lenguaje que incite a apostar. Enlaces o patrocinios solo de casas con permiso de la SEGOB, marcados como patrocinados.
- No copiar notas de otros medios: redactar con palabras propias y citar la fuente. No inventar declaraciones, cifras ni resultados.
- Contenido con `ejemplo: true` o `"ejemplo": true` es provisional y debe reemplazarse antes del lanzamiento.

## Migración desde WordPress
- Las 8 notas reales y las páginas se migraron del export (nov 2026). El resto del WordPress era contenido demo de la plantilla.
- Las imágenes todavía se cargan desde `14segundosports.com.mx/wp-content/...`. Lista completa en `migracion/imagenes-wordpress.txt`: hay que descargarlas a `public/img/` y cambiar las rutas **antes** de apagar el WordPress o apuntar el dominio.
- Los enlaces viejos `/?p=ID` y `/?page_id=ID` redirigen a las URLs nuevas desde la portada.
- Posiciones, líderes y picks están vacíos a propósito: solo se llenan con datos oficiales.

## Automatizaciones previstas
- `dist/feed.xml` y `dist/api/noticias.json`: los consumen `fb-autopost` y `tiktok-autopilot` para publicar en redes.
- La app de anotación de la Liga 14 Segundos escribirá en `data/juegos.json`, `posiciones.json` y `lideres.json`.
- Tarea programada diaria (antes de las 10:00, hora del centro de México): redacta las 3 notas del día para el carrusel y abre un PR para revisión; al hacer merge se publican.
