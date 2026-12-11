// Prueba de local/reglamento-2027.js (botón "Revisar reglamento 2027" del editor).
// Uso: node tests/reglamento-2027-prueba.js        (desde tools/rcj-line-offline)
// 1) Los 8 mapas oficiales 2026, numerados con el pathFinder del editor: imprime los avisos para explicarlos.
// 2) Un caso armado por cada aviso: cada uno tiene que dar SU aviso (y el mapa base, ninguno nuevo).
'use strict';
const fs = require('fs'), vm = require('vm'), path = require('path');
const APP = path.join(__dirname, '..');
const revisar = require(path.join(APP, 'local', 'reglamento-2027.js'));

const ctx = { console: { log() {} } };
vm.createContext(ctx);
vm.runInContext(fs.readFileSync(path.join(APP, 'javascripts', 'pathFinder.js'), 'utf8') + '\nthis.pf = pathFinder;', ctx);
const juegos = JSON.parse(fs.readFileSync(path.join(APP, 'data', 'tilesets.json'), 'utf8'));
const porImagen = {};
juegos[0].tiles.forEach(t => { porImagen[t.tileType.image] = t.tileType; });

function numerar(mapa) {
  const dic = [];
  for (const k of Object.keys(mapa.tiles)) {
    const t = mapa.tiles[k]; const [x, y, z] = k.split(',').map(Number);
    Object.assign(t, { x, y, z, index: [], next: [] });
    dic[k] = t;
  }
  ctx.pf({ startTile: mapa.startTile, startTile2: mapa.startTile2, tiles: dic });
  return mapa;
}
const leer = f => JSON.parse(fs.readFileSync(f, 'utf8'));
const copia = o => JSON.parse(JSON.stringify(o));
let fallas = 0;
function chequear(nombre, cond, detalle) {
  console.log((cond ? 'OK    ' : 'FALLA ') + nombre + (cond ? '' : '  ' + JSON.stringify(detalle)));
  if (!cond) fallas++;
}

// ---------------------------------------------------------------- 1) los 8 oficiales
const DIR = path.join(APP, 'data', 'mapas_oficiales_2026');
const indice = leer(path.join(DIR, 'indice.json'));
const avisosOficiales = {};
for (const e of indice.mapas) {
  const m = numerar(leer(path.join(DIR, e.archivo)));
  const pasos = Object.values(m.tiles).reduce((a, t) => a + t.index.length, 0);
  const av = revisar(m);
  avisosOficiales[e.nombre] = av;
  console.log(`\n== ${e.nombre} (${pasos} pasos): ${av.length} aviso(s)`);
  av.forEach(a => console.log(`   [${a.art}] ${a.baldosa} ${a.texto}`));
}

// Avisos esperados en los oficiales (revisados uno por uno el 11-dic-2026; ver LEEME de la fase 5)
const ESPERADOS = { RL2026D1_4: ['3.5.7 (1,4) piso 0'], RL2026D2_3: ['3.5.7 (2,3) piso 0'] };
for (const e of indice.mapas) {
  const got = avisosOficiales[e.nombre].map(a => a.art + ' ' + a.baldosa);
  chequear('avisos de ' + e.nombre + ' = ' + JSON.stringify(ESPERADOS[e.nombre] || []), JSON.stringify(got) === JSON.stringify(ESPERADOS[e.nombre] || []), got);
}

// ---------------------------------------------------------------- 2) un caso por aviso
console.log('\n== casos armados');
const base = numerar(leer(path.join(DIR, 'RL2026D1_1.json')));
const avBase = revisar(base).map(a => a.art + a.baldosa + a.texto);
function nuevos(m) { return revisar(m).filter(a => avBase.indexOf(a.art + a.baldosa + a.texto) < 0); }
function sinElementos(t) { const tt = t.tileType, it = t.items; return !tt.gaps && !tt.intersections && !tt.seesaw && !it.obstacles && !it.speedbumps && !it.rampPoints && !t.levelUp && !t.levelDown && !/^ev\d|exit|seesaw/.test(tt.image); }
const claves = Object.keys(base.tiles);

// a) obstáculo en el borde de la pista
{
  const m = copia(base);
  const k = claves.find(k => { const [x, y, z] = k.split(',').map(Number); return z === 0 && (x === 0 || y === 0) && sinElementos(m.tiles[k]) && !m.tiles[k].checkPoint && k !== '0,0,0'; });
  m.tiles[k].items.obstacles = 1;
  const n = nuevos(m);
  chequear('obstáculo en el borde de la pista -> 3.5.7 en ' + k, n.length === 1 && n[0].art === '3.5.7' && /borde de la pista/.test(n[0].texto), n);
}
// b) obstáculo al lado de una rampa (lejos del borde)
{
  const m = copia(base);
  const rampas = claves.filter(k => m.tiles[k].levelUp || m.tiles[k].levelDown).map(k => k.split(',').map(Number));
  const k = claves.find(k => {
    const [x, y, z] = k.split(',').map(Number);
    return x > 0 && y > 0 && x < base.width - 1 && y < base.length - 1 && z === 0 && sinElementos(m.tiles[k]) && !m.tiles[k].checkPoint &&
      rampas.some(([rx, ry]) => Math.abs(rx - x) <= 1 && Math.abs(ry - y) <= 1);
  });
  m.tiles[k].items.obstacles = 1;
  const n = nuevos(m);
  chequear('obstáculo al lado de una rampa -> 3.5.7 en ' + k, n.length === 1 && n[0].art === '3.5.7' && /inclinada/.test(n[0].texto), n);
}
// c) checkpoint en una baldosa con gap
{
  const m = copia(base);
  const k = claves.find(k => m.tiles[k].tileType.gaps > 0 && !m.tiles[k].checkPoint);
  m.tiles[k].checkPoint = true;
  const n = nuevos(m);
  chequear('checkpoint en un gap -> 3.4.2 en ' + k, n.length === 1 && n[0].art === '3.4.2' && /gap/.test(n[0].texto), n);
}
// d) sube y baja con una loma
{
  const m = copia(base);
  const k = claves.find(k => m.tiles[k].tileType.image === 'seesaw.png');
  m.tiles[k].items.speedbumps = 1;
  const n = nuevos(m);
  chequear('sube y baja con una loma -> 3.8.3 en ' + k, n.length === 1 && n[0].art === '3.8.3' && /loma/.test(n[0].texto), n);
}
// e) sin meta
{
  const m = copia(base);
  const k = claves.find(k => m.tiles[k].tileType.image === 'exit.png');
  delete m.tiles[k];
  const n = nuevos(m);
  chequear('sin meta -> aviso de meta', n.some(a => a.art === 'meta'), n);
}
// Mapas chicos hechos a mano (recorrido numerado a mano en el orden de las claves)
function chico(lista, extra) {
  const tiles = {};
  lista.forEach(([k, img, opc], i) => {
    tiles[k] = Object.assign({ tileType: copia(porImagen[img]), items: { obstacles: 0, speedbumps: 0, rampPoints: false }, rot: 0, checkPoint: false, index: [i] }, opc || {});
  });
  return Object.assign({ tiles, startTile: { x: 0, y: 0, z: 0 }, width: 12, length: 3, height: 3 }, extra || {});
}
const recta = n => Array.from({ length: n }, (_, i) => [i + ',1,0', 'tile-0.png']);
// f) menos de 8 baldosas
{
  const m = chico([['0,1,0', 'tile-0.png'], ...recta(6).slice(1), ['6,1,0', 'exit.png']], { startTile: { x: 0, y: 1, z: 0 } });
  const n = revisar(m);
  chequear('5 baldosas sin contar salida y meta -> 3.1.3', n.length === 1 && n[0].art === '3.1.3' && /Tiene 5 baldosas/.test(n[0].texto), n);
}
const conMeta = (l, k) => [...l, [k, 'exit.png']];
// g) sube y baja enseguida (pico)
{
  const l = [...recta(4), ['4,1,0', 'tile-0.png', { levelUp: 'right' }], ['5,1,1', 'tile-0.png', { levelDown: 'right' }], ['6,1,0', 'tile-0.png'], ['7,1,0', 'tile-0.png'], ['8,1,0', 'tile-0.png'], ['9,1,0', 'tile-0.png']];
  const n = revisar(chico(conMeta(l, '10,1,0'), { startTile: { x: 0, y: 1, z: 0 } }));
  chequear('rampa que baja justo después de subir -> 3.7.6', n.length === 1 && n[0].art === '3.7.6' && /forma un pico/.test(n[0].texto), n);
}
// h) la misma subida con una baldosa plana arriba: no es pico
{
  const l = [...recta(4), ['4,1,0', 'tile-0.png', { levelUp: 'right' }], ['5,1,1', 'tile-0.png'], ['6,1,1', 'tile-0.png', { levelDown: 'right' }], ['7,1,0', 'tile-0.png'], ['8,1,0', 'tile-0.png'], ['9,1,0', 'tile-0.png']];
  const n = revisar(chico(conMeta(l, '10,1,0'), { startTile: { x: 0, y: 1, z: 0 } }));
  chequear('subida, plano y bajada -> sin avisos', n.length === 0, n);
}
// i) cambio de piso sin rampa
{
  const l = [...recta(5), ['5,1,1', 'tile-0.png'], ['6,1,1', 'tile-0.png'], ['7,1,1', 'tile-0.png'], ['8,1,1', 'tile-0.png']];
  const n = revisar(chico(conMeta(l, '9,1,1'), { startTile: { x: 0, y: 1, z: 0 } }));
  chequear('sube de piso sin rampa -> alturas', n.length === 1 && n[0].art === 'alturas' && /5,1\) piso 1/.test(n[0].baldosa), n);
}
// k) valle: baja y enseguida sube en una sola baldosa inclinada
{
  const plano1 = n => Array.from({ length: n }, (_, i) => [i + ',1,1', 'tile-0.png']);
  const l = [...plano1(4), ['4,1,1', 'tile-0.png', { levelDown: 'right' }], ['5,1,0', 'tile-0.png', { levelUp: 'right' }], ['6,1,1', 'tile-0.png'], ['7,1,1', 'tile-0.png'], ['8,1,1', 'tile-0.png'], ['9,1,1', 'tile-0.png']];
  const n = revisar(chico(conMeta(l, '10,1,1'), { startTile: { x: 0, y: 1, z: 1 } }));
  chequear('rampa que sube justo después de bajar -> 3.7.6 (valle)', n.length === 1 && n[0].art === '3.7.6' && /forma un valle/.test(n[0].texto), n);
}
// l) rampa que dice que sube pero la baldosa siguiente está en el mismo piso
{
  const l = [...recta(4), ['4,1,0', 'tile-0.png', { levelUp: 'right' }], ['5,1,0', 'tile-0.png'], ['6,1,0', 'tile-0.png'], ['7,1,0', 'tile-0.png'], ['8,1,0', 'tile-0.png']];
  const n = revisar(chico(conMeta(l, '9,1,0'), { startTile: { x: 0, y: 1, z: 0 } }));
  chequear('rampa que dice que sube y no sube -> alturas', n.length === 1 && n[0].art === 'alturas' && /dice que sube/.test(n[0].texto), n);
}
// j) cruce dentro de la zona de evacuación (en un puente que pasa por arriba)
{
  const m = copia(base);
  const ev = claves.find(k => /^ev\d\.png$/.test(m.tiles[k].tileType.image));
  const [x, y] = ev.split(',').map(Number);
  m.tiles[x + ',' + y + ',1'] = { tileType: copia(porImagen['tile-30.png']), items: { obstacles: 0, speedbumps: 0, rampPoints: false }, rot: 0, checkPoint: false, index: [] };
  const n = nuevos(m);
  chequear('cruce dentro de la zona de evacuación -> 3.6.1', n.some(a => a.art === '3.6.1'), n);
}
console.log(fallas ? `\n${fallas} FALLA(S)` : '\nTODO OK');
process.exitCode = fallas ? 1 : 0;
