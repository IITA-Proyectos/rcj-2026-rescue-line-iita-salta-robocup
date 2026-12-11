/*
 * [rcj-line-offline] AGREGADO (11-dic-2026): botón "Mapas oficiales 2026" de la página de mapas.
 *
 * Carga los 8 mapas oficiales de la RoboCup 2026 (data/mapas_oficiales_2026, exportados del editor oficial) con la
 * MISMA importación que el botón "Importar JSON" (RCJLocal.ingestMap). Reglas:
 *  - No duplica: si en la competencia ya hay un mapa con ese nombre, se saltea y se informa "ya estaba".
 *  - Si el juego de baldosas del mapa no está en el creador, usa Default(2022). Cada baldosa cuyo tipo no esté en
 *    ese juego se busca por su imagen; si una imagen no existe, ese mapa no se carga y se informa el error.
 *  - Después de cargar, cuenta los pasos del recorrido con el pathFinder del servidor local (el mismo que usa la
 *    app al guardar) y los compara con los de indice.json.
 * No depende de Angular: la usa local/ui/mapas.js y la prueban tests/backend-oficiales-2026.html.
 */
(function () {
  'use strict';
  var R = window.RCJLocal = window.RCJLocal || {};
  var BASE = 'data/mapas_oficiales_2026/';
  var DEFAULT_2022 = '5c19d2439590f2d68b15b302';

  async function leerJSON(url) {
    var r = await fetch(url, { cache: 'no-cache' });
    if (!r.ok) throw new Error('No se pudo leer ' + url + ' (HTTP ' + r.status + ')');
    return r.json();
  }

  function idDe(v) { return (v && typeof v === 'object') ? v._id : v; }

  /* Devuelve el mapa listo para ingestMap y si hubo que cambiar el juego de baldosas. */
  function adaptarJuego(mapa, juegos) {
    var id = idDe(mapa.tileSet);
    var juego = juegos.filter(function (j) { return j._id === id; })[0];
    if (juego) return { mapa: mapa, juegoCambiado: false };
    var def = juegos.filter(function (j) { return j._id === DEFAULT_2022; })[0];
    if (!def) throw new Error('El juego de baldosas ' + id + ' no está y tampoco Default(2022)');
    var porId = {}, porImagen = {};
    (def.tiles || []).forEach(function (t) {
      var tt = t.tileType || {};
      porId[tt._id] = tt;
      porImagen[tt.image] = tt;
    });
    var faltan = [];
    Object.keys(mapa.tiles || {}).forEach(function (k) {
      var tile = mapa.tiles[k];
      var tid = idDe(tile.tileType);
      if (porId[tid]) return;
      var img = tile.tileType && tile.tileType.image;
      if (img && porImagen[img]) tile.tileType = JSON.parse(JSON.stringify(porImagen[img]));
      else faltan.push(k + ' (' + (img || tid) + ')');
    });
    if (faltan.length) throw new Error('Su juego de baldosas no está y en Default(2022) faltan: ' + faltan.join(', '));
    mapa.tileSet = DEFAULT_2022;
    return { mapa: mapa, juegoCambiado: true };
  }

  /* Pasos del recorrido de un mapa guardado: indexCount que calculó el pathFinder del servidor local al guardarlo. */
  async function pasosGuardados(id) {
    var r = await R.api.request('GET', '/api/maps/line/' + id);
    var m = r && r.data;
    return (m && typeof m.indexCount === 'number') ? m.indexCount : null;
  }

  /*
   * RCJLocal.cargarMapasOficiales2026(competencia, liga[, base]) -> Promise<[resultado]>
   * resultado = {archivo, nombre, ok, id?, yaEstaba?, juegoCambiado?, finished?, pasosEsperados, pasos?, error?}
   */
  R.cargarMapasOficiales2026 = async function (competition, league, base) {
    base = base || BASE;
    var indice = await leerJSON(base + 'indice.json');
    var existentes = (await R.store.list('lineMaps', function (m) { return m.competition === competition; }))
      .map(function (m) { return m.name; });
    var juegos = await R.store.list('tileSets');
    var res = [];
    for (var i = 0; i < indice.mapas.length; i++) {
      var e = indice.mapas[i];
      var fila = { archivo: e.archivo, nombre: e.nombre, pasosEsperados: e.pasos, ok: false };
      try {
        if (existentes.indexOf(e.nombre) >= 0) {
          fila.ok = true;
          fila.yaEstaba = true;
        } else {
          var mapa = await leerJSON(base + e.archivo);
          if (mapa.name !== e.nombre) throw new Error('El archivo dice "' + mapa.name + '" y el índice "' + e.nombre + '"');
          var a = adaptarJuego(mapa, juegos);
          fila.id = await R.ingestMap(a.mapa, { competition: competition, league: league || 'Line' });
          fila.ok = true;
          fila.juegoCambiado = a.juegoCambiado;
          fila.finished = !!mapa.finished;
          fila.pasos = await pasosGuardados(fila.id);
          if (fila.pasos !== null && fila.pasos !== e.pasos) {
            fila.ok = false;
            fila.error = 'el recorrido da ' + fila.pasos + ' pasos y tendría que dar ' + e.pasos;
          }
          existentes.push(e.nombre);
        }
      } catch (err) {
        fila.ok = false;
        fila.error = (err && err.message) || String(err);
      }
      res.push(fila);
    }
    return res;
  };

  R.MAPAS_OFICIALES_2026 = BASE;
})();
