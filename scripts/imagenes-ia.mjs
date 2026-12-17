// Genera imágenes ilustrativas con Gemini para las entradas de data/imagenes-ia.json que aún no existan.
// Uso: GEMINI_API_KEY=... node scripts/imagenes-ia.mjs   → public/img/ia/<slug>.jpg
// Corre en GitHub Actions (.github/workflows/imagenes-ia.yml); la clave vive solo en los secretos del repositorio.
import fs from 'node:fs';
import path from 'node:path';

const MODELO = 'gemini-nano-banana-2.1';
const MAX_POR_CORRIDA = 5; // cada imagen tiene costo
const ESTILO = 'Fotografía deportiva realista, horizontal 16:9. Sujeto principal en el tercio izquierdo; lado derecho oscuro y despejado. Sin personas reconocibles ni rostros, sin logotipos, sin marcas, sin uniformes de equipos reales, sin letras ni números. El balón y el aro con proporciones correctas.';
const clave = process.env.GEMINI_API_KEY;
if (!clave) { console.error('✖ Falta el secreto GEMINI_API_KEY en GitHub (Settings → Secrets and variables → Actions).'); process.exit(1); }

const raiz = path.resolve(import.meta.dirname, '..');
const destino = path.join(raiz, 'public/img/ia');
const escenas = JSON.parse(fs.readFileSync(path.join(raiz, 'data/imagenes-ia.json'), 'utf8'));
fs.mkdirSync(destino, { recursive: true });

const pendientes = Object.entries(escenas)
  .filter(([slug]) => /^[a-z0-9-]+$/.test(slug) && !fs.existsSync(path.join(destino, `${slug}.jpg`)))
  .slice(0, MAX_POR_CORRIDA);
let fallas = 0;
for (const [slug, escena] of pendientes) {
  try {
    const r = await fetch('https://generativelanguage.googleapis.com/v1beta/interactions', {
      method: 'POST',
      headers: { 'x-goog-api-key': clave, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model: MODELO,
        input: `${escena}. ${ESTILO}`,
        response_format: { type: 'image', mime_type: 'image/jpeg', aspect_ratio: '16:9', image_size: '2K' },
      }),
      signal: AbortSignal.timeout(120000),
    });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(`HTTP ${r.status}: ${j.error?.message || 'sin detalle'}`);
    // La imagen llega en output_image.data o dentro de los pasos de salida.
    const buscar = (o) => {
      if (!o || typeof o !== 'object') return null;
      if (typeof o.data === 'string' && o.data.length > 10000) return o.data;
      for (const v of Object.values(o)) { const x = buscar(v); if (x) return x; }
      return null;
    };
    const datos = j.output_image?.data || buscar(j);
    if (!datos) throw new Error(`respuesta sin imagen (campos: ${Object.keys(j).join(', ')})`);
    const buf = Buffer.from(datos, 'base64');
    if (buf[0] !== 0xff || buf[1] !== 0xd8) throw new Error('la respuesta no es un JPEG');
    fs.writeFileSync(path.join(destino, `${slug}.jpg`), buf);
    console.log(`✔ ${slug} (${Math.round(buf.length / 1024)} KB)`);
  } catch (e) { fallas++; console.error(`✖ ${slug}: ${e.message}`); }
}
console.log(`${pendientes.length - fallas} imágenes generadas, ${fallas} con error`);
if (fallas) process.exitCode = 1;
