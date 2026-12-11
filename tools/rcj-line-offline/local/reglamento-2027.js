/*
 * [rcj-line-offline] AGREGADO (11-dic-2026): botón "Revisar reglamento 2027" del editor.
 *
 * RCJLocal.revisarReglamento2027(mapa) -> [{art, baldosa, texto}]
 *   mapa = {tiles: {"x,y,z": baldosa}, startTile, width, length, height}, como lo tiene el editor después de numerar el
 *   recorrido (cada baldosa con tileType completo, items, levelUp, levelDown, checkPoint e index).
 * Solo AVISA: no bloquea guardar ni exportar. Los artículos son del reglamento RCJ Rescue Line 2027
 * (versión del 12-nov-2026). Los mapas no dicen dónde va el obstáculo dentro de la baldosa: los avisos de distancia
 * suponen que está en el centro (15 cm de cada borde, 21 cm de cada esquina) y dicen "puede quedar".
 * Funciona en el navegador (window.RCJLocal) y en node (module.exports) para las pruebas.
 */
(function (raiz) {
  'use strict';
  var R = raiz.RCJLocal = raiz.RCJLocal || {};

  var DIRS = { top: [0, -1], right: [1, 0], bottom: [0, 1], left: [-1, 0] };
  var OPUESTO = { top: 'bottom', bottom: 'top', left: 'right', right: 'left' };
  var EVAC_IMG = /^ev\d\.png$/;

  function clave(x, y, z) { return x + ',' + y + ',' + z; }
  function coords(k) { return k.split(',').map(Number); }
  function tipo(t) { return (t && t.tileType && typeof t.tileType === 'object') ? t.tileType : {}; }
  function items(t) { return (t && t.items) || {}; }
  function esEvac(t) { return EVAC_IMG.test(tipo(t).image || ''); }
  function esMeta(t) { return tipo(t).image === 'exit.png'; }
  function esRampa(t) { return !!(t && (t.levelUp || t.levelDown)); }
  function esSubeBaja(t) { return Number(tipo(t).seesaw) > 0 || tipo(t).image === 'seesaw.png'; }
  function nombre(k) { var c = coords(k); return '(' + c[0] + ',' + c[1] + ') piso ' + c[2]; }

  /* Elementos que dan puntos en la baldosa (5.6.1): gap, cruce o callejón, sube y baja, obstáculo, loma, rampa. */
  function elementos(t) {
    var e = [], tt = tipo(t), it = items(t);
    if (Number(tt.gaps) > 0) e.push('gap');
    if (Number(tt.intersections) > 0) e.push('cruce');
    if (esSubeBaja(t)) e.push('sube y baja');
    if (Number(it.obstacles) > 0) e.push('obstáculo');
    if (Number(it.speedbumps) > 0) e.push('loma');
    if (esRampa(t) || it.rampPoints) e.push('rampa');
    return e;
  }

  /* Recorrido en orden (por los index del pathFinder), con adónde va en cada pasada (next, paralelo a index). */
  function pasosRecorrido(tiles) {
    var lista = [];
    Object.keys(tiles).forEach(function (k) {
      var idx = tiles[k].index || [], nx = tiles[k].next || [];
      idx.forEach(function (i, j) { lista[i] = { k: k, next: nx[j] }; });
    });
    return lista.filter(Boolean);
  }

  /* ¿Del paso s se pasa directo al paso s2? Con el next del pathFinder; sin next, si son vecinas. Así no se cuentan
     los saltos de la numeración (entrada y salida de la zona de evacuación). */
  function seguido(s, s2) {
    if (s.next !== undefined && s.next !== null) return s.next === s2.k;
    return !!ladoHacia(s.k, s2.k);
  }

  function ladoHacia(a, b) {
    var ca = coords(a), cb = coords(b), dx = cb[0] - ca[0], dy = cb[1] - ca[1];
    for (var d in DIRS) if (DIRS[d][0] === dx && DIRS[d][1] === dy) return d;
    return null;
  }

  R.revisarReglamento2027 = function (mapa) {
    var tiles = (mapa && mapa.tiles) || {};
    var claves = Object.keys(tiles).filter(function (k) { return tiles[k] && tiles[k].tileType; });
    var W = Number(mapa.width), L = Number(mapa.length);
    var avisos = [];
    function avisar(art, k, texto) { avisos.push({ art: art, baldosa: k ? nombre(k) : '', texto: texto }); }

    var porXY = {};
    claves.forEach(function (k) {
      var c = coords(k), xy = c[0] + ',' + c[1];
      (porXY[xy] = porXY[xy] || []).push(k);
    });
    var evac = claves.filter(function (k) { return esEvac(tiles[k]); });
    var pasos = pasosRecorrido(tiles);
    var st = mapa.startTile || {};
    var inicio = (st.x !== undefined) ? clave(st.x, st.y, st.z) : null;

    // Meta
    var metas = claves.filter(function (k) { return esMeta(tiles[k]); });
    if (!metas.length) avisar('meta', null, 'Falta la baldosa de meta (exit).');

    // 3.1.3 al menos 8 baldosas sin contar la salida y la meta (ni la zona de evacuación)
    var deLinea = claves.filter(function (k) { return !esEvac(tiles[k]) && !esMeta(tiles[k]) && k !== inicio; });
    if (deLinea.length < 8) avisar('3.1.3', null, 'Tiene ' + deLinea.length + ' baldosas sin contar la salida y la meta; el mínimo es 8.');

    // 3.4.2 checkpoints sin elementos de puntaje
    claves.forEach(function (k) {
      if (!tiles[k].checkPoint) return;
      var e = elementos(tiles[k]);
      if (e.length) avisar('3.4.2', k, 'Checkpoint en una baldosa con elementos de puntaje: ' + e.join(', ') + '.');
    });

    // 3.5.7 obstáculos a 25 cm o más del borde de la pista, del borde de un piso elevado y de las baldosas inclinadas
    claves.forEach(function (k) {
      var t = tiles[k];
      if (!(Number(items(t).obstacles) > 0) || esEvac(t)) return;
      var c = coords(k), x = c[0], y = c[1], z = c[2], motivos = [];
      if (x === 0 || y === 0 || (W && x === W - 1) || (L && y === L - 1)) motivos.push('borde de la pista');
      for (var dx = -1; dx <= 1; dx++) {
        for (var dy = -1; dy <= 1; dy++) {
          if (!dx && !dy) continue;
          var xy = (x + dx) + ',' + (y + dy);
          var vecinas = porXY[xy] || [];
          if (vecinas.some(function (v) { return esRampa(tiles[v]); })) motivos.push('baldosa inclinada en ' + '(' + xy + ')');
          var dentro = x + dx >= 0 && y + dy >= 0 && (!W || x + dx < W) && (!L || y + dy < L);   // afuera ya es 'borde de la pista'
          if ((!dx || !dy) && dentro) {
            if (z > 0 && !vecinas.some(function (v) { return coords(v)[2] === z || (esRampa(tiles[v]) && Math.abs(coords(v)[2] - z) <= 1); })) {
              motivos.push('borde del piso elevado hacia (' + xy + ')');
            }
          }
        }
      }
      if (esRampa(t)) motivos.push('la baldosa misma está inclinada');
      if (motivos.length) avisar('3.5.7', k, 'El obstáculo puede quedar a menos de 25 cm de: ' + motivos.filter(function (m, i) { return motivos.indexOf(m) === i; }).join('; ') + '.');
    });

    // 3.6.1 sin cruces en la zona de evacuación
    if (evac.length) {
      var xs = evac.map(function (k) { return coords(k)[0]; }), ys = evac.map(function (k) { return coords(k)[1]; });
      var x0 = Math.min.apply(null, xs), x1 = Math.max.apply(null, xs), y0 = Math.min.apply(null, ys), y1 = Math.max.apply(null, ys);
      claves.forEach(function (k) {
        var c = coords(k);
        if (Number(tipo(tiles[k]).intersections) > 0 && c[0] >= x0 && c[0] <= x1 && c[1] >= y0 && c[1] <= y1) {
          avisar('3.6.1', k, 'Cruce dentro de la zona de evacuación.');
        }
      });
    }

    // 3.7.6 una rampa no baja justo después de subir (pico) ni sube justo después de bajar (valle): una sola baldosa
    // inclinada arriba (o abajo) entre dos más bajas (o más altas). Las medias vueltas que vuelven a la misma baldosa no
    // cuentan. Los pisos son los z del editor: levelUp/levelDown dicen a qué piso se llega al cruzar ese borde.
    for (var i = 1; i + 1 < pasos.length; i++) {
      var a = pasos[i - 1].k, b = pasos[i].k, c = pasos[i + 1].k;
      if (a === c || !seguido(pasos[i - 1], pasos[i]) || !seguido(pasos[i], pasos[i + 1]) || !ladoHacia(a, b) || !ladoHacia(b, c) || !esRampa(tiles[b])) continue;
      var za = coords(a)[2], zb = coords(b)[2], zc = coords(c)[2];
      if (zb > za && zb > zc) avisar('3.7.6', b, 'Baja justo después de subir: la baldosa inclinada de arriba no tiene una parte plana (forma un pico).');
      if (zb < za && zb < zc) avisar('3.7.6', b, 'Sube justo después de bajar: la baldosa inclinada de abajo no tiene una parte plana (forma un valle).');
    }

    // 3.8 sube y baja: baldosa común, sin elementos de puntaje
    claves.forEach(function (k) {
      var t = tiles[k];
      if (!esSubeBaja(t)) return;
      var e = elementos(t).filter(function (x) { return x !== 'sube y baja'; });
      if (e.length) avisar('3.8.3', k, 'El sube y baja tiene elementos de puntaje: ' + e.join(', ') + '.');
    });

    // Alturas: en cada paso del recorrido entre baldosas vecinas, el cambio de piso tiene que estar explicado por una rampa
    // (levelUp/levelDown de cualquiera de las dos) y no contradecirla.
    for (var j = 1; j < pasos.length; j++) {
      var p = pasos[j - 1].k, q = pasos[j].k, d = ladoHacia(p, q);
      if (!d || !seguido(pasos[j - 1], pasos[j])) continue;   // callejón, puente o salto de la numeración: no se comparan
      var tp = tiles[p], tq = tiles[q], dz = coords(q)[2] - coords(p)[2];
      var problemas = [];
      if (Math.abs(dz) >= 2) problemas.push('cambia ' + Math.abs(dz) + ' pisos en un paso');
      else if (dz !== 0 && !esRampa(tp) && !esRampa(tq)) problemas.push('cambia de piso y ninguna de las dos es rampa');
      if (tp.levelUp === d && dz !== 1) problemas.push(nombre(p) + ' dice que sube hacia ' + d);
      if (tp.levelDown === d && dz !== -1) problemas.push(nombre(p) + ' dice que baja hacia ' + d);
      if (tq.levelUp === OPUESTO[d] && dz !== -1) problemas.push(nombre(q) + ' dice que desde ahí se sube hacia ' + OPUESTO[d]);
      if (tq.levelDown === OPUESTO[d] && dz !== 1) problemas.push(nombre(q) + ' dice que desde ahí se baja hacia ' + OPUESTO[d]);
      if (problemas.length) avisar('alturas', q, 'Las alturas no cierran al pasar de ' + nombre(p) + ': ' + problemas.join('; ') + '.');
    }

    return avisos;
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = R.revisarReglamento2027;
})(typeof window !== 'undefined' ? window : globalThis);
