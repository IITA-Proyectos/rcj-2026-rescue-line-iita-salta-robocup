/*
 * [rcj-line-offline] AGREGADO (11-dic-2026): botón "Revisar reglamento 2027" del editor.
 * Usa RCJLocal.revisarReglamento2027 (local/reglamento-2027.js) con el mapa tal como lo tiene el editor (baldosas ya
 * numeradas por el pathFinder) y muestra los avisos en una ventana de SweetAlert2. Solo avisa: no cambia el mapa ni
 * impide guardar o exportar. No toca el controlador oficial (javascripts/admin/mapEditor/line_2026.js): engancha la
 * función en $rootScope y el botón le pasa los datos.
 */
(function () {
  'use strict';
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  app.run(['$rootScope', function ($rootScope) {
    $rootScope.revisarReglamento2027 = function (mapa) {
      var avisos;
      try {
        avisos = RCJLocal.revisarReglamento2027(mapa);
      } catch (e) {
        Swal.fire({ title: 'Reglamento 2027', text: 'No se pudo revisar el mapa: ' + ((e && e.message) || e), icon: 'error' });
        return;
      }
      var lista = avisos.length
        ? '<ul id="avisosReglamento2027" style="text-align: left; padding-left: 1.2em; margin: 0;">' + avisos.map(function (a) {
            return '<li style="margin-bottom: .4em;"><strong>' + esc(a.art) + '</strong> ' + (a.baldosa ? '<em>' + esc(a.baldosa) + '</em>: ' : '') + esc(a.texto) + '</li>';
          }).join('') + '</ul>'
        : '<p id="avisosReglamento2027">No hay avisos.</p>';
      Swal.fire({
        title: 'Reglamento 2027: ' + (avisos.length ? avisos.length + (avisos.length === 1 ? ' aviso' : ' avisos') : 'sin avisos'),
        html: lista + '<p class="small text-muted mt-3 mb-0">Son avisos: no impiden guardar ni exportar. Las distancias de los obstáculos suponen que van en el centro de la baldosa.</p>',
        icon: avisos.length ? 'warning' : 'success',
        width: 720,
        showCloseButton: true,
        confirmButtonText: 'Cerrar'
      });
    };
  }]);
})();
