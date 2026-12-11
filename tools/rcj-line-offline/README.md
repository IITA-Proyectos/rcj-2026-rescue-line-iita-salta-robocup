# RCJ Rescue Line offline (IITA Salta)

Copia offline del **editor de mapas** y la **tablet del juez** de Rescue Line 2026 del RCJ CMS
(https://intl.rcj.cloud), más un **registro de corridas** para entrenar como si fuera oficial.
Todo corre en el navegador: no necesita servidor ni internet para puntuar.

- **Origen:** [robocup-junior/rcj-rescue-cms](https://github.com/robocup-junior/rcj-rescue-cms), rama `develop/2026`,
  commit `d805502` (licencia MIT, ver `LICENSE-rcj-rescue-cms.txt`). El puntaje, la numeración del recorrido y el
  editor usan el código oficial sin cambios.
- **Uso:** entrenamiento. Cada dispositivo (PC, celular o tablet) puede hacer todo solo: armar mapas, puntuar,
  firmar, ver ranking y estadísticas.

## Cómo abrirla

| Dónde | Cómo |
|---|---|
| **PC con Windows** | Doble clic en `RCJ-Line-Offline.exe` (se arma con `herramientas/construir_exe.py`). Abre `http://localhost:8766`. |
| **Celular / tablet, sin PC** | Abrir en Chrome `https://iita-proyectos.github.io/rcj-2026-rescue-line-iita-salta-robocup/` una vez con internet y tocar **Instalar app**. Después funciona sin internet. |
| **Celular por la WiFi de la PC** | Con el `.exe` abierto, entrar a la dirección que muestra su ventana (`http://IP-de-la-PC:8766`). Si no conecta, permitir la app en el firewall o poner la red como Privada. |
| **Desarrollo** | `python tools/rcj-line-offline/herramientas/servir.py` (sin caché vieja). |

## Flujo de un entrenamiento

1. **Mapas:** importar el JSON exportado del editor oficial (o armarlo en el editor) y marcarlo como terminado.
2. **Inicio → Corrida rápida:** elegir mapa y equipo; abre el juez.
3. **Juez:** pre-chequeo → Iniciar → tocar baldosas, LoPs, víctimas y exit bonus → **Go NEXT**.
4. **Firma:** revisar el desglose, anotar en el comentario la versión del robot/firmware y enviar.
5. **Ranking / Estadísticas / Planillas:** evolución y dónde falla el robot.

La sección **En vivo** del juez muestra el porcentaje del puntaje máximo posible del mapa.

## Mapas oficiales y reglamento 2027

- **Mapas → "Mapas oficiales 2026"** carga los 8 mapas oficiales de la RoboCup 2026 (`data/mapas_oficiales_2026`) con la misma importación que "Importar JSON":
  - los que ya estén cargados no se duplican;
  - cada uno informa sus pasos del recorrido (D1_1 38, D1_2 44, D1_3 37, D1_4 47, D2_1 43, D2_2 47, D2_3 59, D2_4 43);
  - si el juego de baldosas de un mapa no está en el creador, usa Default(2022).
- **Editor → botón del martillo ("Revisar reglamento 2027")** lista avisos del reglamento 2027. No impide guardar ni exportar. Revisa:
  - que haya al menos 8 baldosas (3.1.3);
  - que ningún checkpoint esté en una baldosa con elementos de puntaje (3.4.2);
  - que los obstáculos estén a 25 cm o más del borde y de las rampas (3.5.7);
  - que no haya cruces dentro de la zona de evacuación (3.6.1);
  - que las rampas no formen pico ni valle (3.7.6);
  - que el sube y baja no tenga elementos de puntaje (3.8.3);
  - que haya meta y que las alturas cierren.

  Los avisos de distancia suponen el obstáculo en el centro de la baldosa. De los oficiales solo avisan D1_4 y D2_3, por un obstáculo pegado a una rampa.
- **Pruebas:**
  - `node tests/reglamento-2027-prueba.js`: los 8 oficiales y 12 casos armados.
  - `tests/backend-oficiales-2026.html`: abrirla con `herramientas/servir.py` en el navegador.
- **Para el simulador:** un mapa exportado del editor se convierte en un mundo de Webots con `pistas_oficiales/mapa_nuevo.py` del repo del simulador (`roboliga-pistas-oficiales`).

> En Edge sin ventana (`tests/*-correr.py`) las páginas quedan en "PENDIENTE", también las que ya existían (por ejemplo `backend-t2t3-mapas.html`). En el navegador normal pasan. Hay que revisar el corredor.

## Datos

Los mapas y las corridas se guardan en el navegador de **cada dispositivo** (IndexedDB), por dirección:
`localhost:8766` y la página de GitHub Pages son registros distintos. No se sincronizan solos.

**Hacé un respaldo al final de cada día:** Configuración → Respaldo → Exportar (y en otro dispositivo, Importar →
Fusionar).

## Opciones (Configuración)

Por defecto la app se comporta como el CMS oficial, salvo estas ayudas para entrenar (se pueden apagar):

- **Recorrido tolerante:** si la línea apunta a una celda vacía, une el empalme para poder puntuar (el juez avisa dónde).
- **Mostrar % del máximo:** sección "En vivo" en juez, firma y vista.
- **Gestos táctiles** en el editor, **cronómetro que sobrevive a una recarga**, **audio**, **pre-chequeo sin fotos**.
- **Corregir errores visuales del CMS** y **solo firma del capitán** (apagadas por defecto).

## Mantenimiento

| Tarea | Comando / archivo |
|---|---|
| Actualizar la lista para usar sin internet (después de cualquier cambio) | `python herramientas/generar_sw.py` |
| Armar el `.exe` | `python herramientas/construir_exe.py --python .venv-exe/Scripts/python.exe` (venv con `pyinstaller`) |
| Volver a copiar archivos del CMS | `herramientas/importar_cms.py` y `herramientas/vendorizar.py` |
| Pruebas | `tests/` (páginas `*.html` para Edge headless y scripts `*-correr.py`) |
| Qué se cambió respecto del CMS y por qué | `cambios/*.md` |
| Versiones y licencias de las librerías | `components/VERSIONES.md` |

La publicación en GitHub Pages la hace `.github/workflows/pages-rcj-line-offline.yml` en cada push a `main` que toque
esta carpeta.
