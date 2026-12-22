// Recalcula la huella (hash) del script de index.html y la escribe en la política de contenido.
// Correr con `npm run csp` cada vez que se cambia el código de la app.
// La política le dice al navegador que sólo ejecute ESE script: si alguien lograra meter código
// en la página (por ejemplo dentro de un dato), el navegador no lo corre.
import { readFileSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

export const ARCHIVO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../index.html');

export function huella(html) {
  const m = /<script>([\s\S]*?)<\/script>/.exec(html);
  if (!m) throw new Error('No encontré el script de la app');
  return 'sha256-' + createHash('sha256').update(m[1], 'utf8').digest('base64');
}
export function huellaEnPolitica(html) {
  const m = /<meta http-equiv="Content-Security-Policy" content="[^"]*'(sha256-[A-Za-z0-9+/=]+)'/.exec(html);
  return m ? m[1] : null;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const html = readFileSync(ARCHIVO, 'utf8'), h = huella(html), vieja = huellaEnPolitica(html);
  if (!vieja) throw new Error('No encontré la política de contenido en index.html');
  if (vieja === h) console.log('La política ya está al día.');
  else { writeFileSync(ARCHIVO, html.replace(vieja, h)); console.log('Política actualizada.'); }
}
