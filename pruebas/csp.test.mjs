// Política de contenido y protección contra código metido en los datos.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { navegador, contexto, APP } from './ayuda.mjs';
import { ARCHIVO, huella, huellaEnPolitica } from '../herramientas/csp/actualizar.mjs';

let b, ctx;
before(async () => { b = await navegador(); ctx = await contexto(b); });
after(async () => { await b.close(); });

const P = `"'><img src=x onerror="window.__xss=1"><svg onload="window.__xss=2">`;

test('La huella de la política coincide con el script (si falla: npm run csp)', () => {
  const html = readFileSync(ARCHIVO, 'utf8');
  assert.equal(huellaEnPolitica(html), huella(html));
});

async function abrir() {
  const p = await ctx.newPage();
  p.errores = []; p.on('pageerror', e => p.errores.push(e.message)); p.on('dialog', d => d.accept());
  await p.addInitScript(() => { window.__violaciones = []; document.addEventListener('securitypolicyviolation', e => window.__violaciones.push(e.violatedDirective + ' ' + e.blockedURI)); });
  await p.goto(APP); await p.evaluate(() => localStorage.clear()); await p.reload();
  await p.waitForFunction(() => typeof estado === 'object' && estado !== null);
  return p;
}

test('La app abre y se usa sin que la política bloquee nada', async () => {
  const p = await abrir();
  await p.evaluate(() => cargarEjemplo());
  for (const r of ['#agentes', '#reportes', '#ajustes', '#inicio']) { await p.evaluate(x => ir(x), r); await p.waitForTimeout(100); }
  assert.deepEqual(await p.evaluate(() => window.__violaciones), []);
  assert.deepEqual(p.errores, []);
  await p.close();
});

test('Ids y valores raros en una copia se descartan al cargarla', async () => {
  const p = await abrir();
  const r = await p.evaluate(P => {
    const d = JSON.parse(JSON.stringify(estado));
    const ag = sellar({ apellido: 'Bien', nombre: 'A', regimen: '233', cargos: [sellar({ pestana: 'cepja-11', catedra: 'X', horario: { 1: { m: { desde: '08:00' + P, hasta: '12:00' } } } }), sellar({ pestana: 'p' + P, catedra: 'Y' })] });
    const malo = sellar({ apellido: 'Malo', nombre: 'B', regimen: '233', cargos: [] }); malo.id = 'z' + P;
    d.config.pestanas.push({ id: 'x' + P, nombre: 'X', tipo: 'cepja' });
    const art = d.articulos.find(a => a.regimen === '233');
    d.agentes.push(ag, malo);
    d.licencias.push(sellar({ agenteId: ag.id, articuloId: art.id, desde: '2026-03-02', hasta: '2026-03-02', cargos: ['c' + P], tramites: { ['sage' + P]: true, sage: true } }));
    d.calendario.push(sellar({ fecha: '2026-03-03', tipo: 'F' + P, desc: 'x' }));
    art.grupo = 'salud' + P; art.tramites = ['sage', 'ug' + P];
    const m = migrar(d, { persistir: false });
    const a2 = m.agentes.find(a => a.id === ag.id), l = m.licencias.at(-1), ar = m.articulos.find(a => a.id === art.id);
    return { agentes: m.agentes.length - estado.agentes.length, hora: a2.cargos[0].horario[1].m.desde, pestanaCargo: a2.cargos[1].pestana, pestanas: m.config.pestanas.length - estado.config.pestanas.length, cargos: l.cargos, tramites: Object.keys(l.tramites),
      calendario: m.calendario.length - estado.calendario.length, grupo: ar.grupo, artTram: ar.tramites };
  }, P);
  assert.deepEqual(r, { agentes: 1, hora: '', pestanaCargo: '', pestanas: 0, cargos: [], tramites: ['sage'], calendario: 0, grupo: 'sistema', artTram: ['sage'] });
  await p.close();
});

test('Aunque un id raro llegue a la pantalla, no se ejecuta nada', async () => {
  const p = await abrir();
  await p.evaluate(P => {
    const ag = sellar({ apellido: 'Id', nombre: 'Raro', regimen: '233', cargos: [] }); ag.id = 'z' + P; estado.agentes.push(ag);
    const art = estado.articulos.find(a => a.regimen === '233');
    const l = sellar({ agenteId: ag.id, articuloId: art.id, desde: hoyISO(), hasta: hoyISO(), cargos: [], tramites: {} }); l.id = 'l' + P; estado.licencias.push(l);
    const n = sellar({ fecha: hoyISO(), texto: 'n' }); n.id = 'n' + P; estado.notas.push(n);
    render(); ir('#agentes'); ir('#inicio');
  }, P);
  await p.waitForTimeout(300);
  assert.equal(await p.evaluate(() => window.__xss), undefined);
  assert.equal(await p.evaluate(() => document.querySelectorAll('img[src=x], svg[onload]').length), 0);
  await p.close();
});
