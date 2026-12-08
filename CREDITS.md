# Créditos y procedencia · Kill Engine

**Kill Engine** es un proyecto independiente, abierto, **sin fines de lucro** y con propósito exclusivamente **educativo y recreativo**.

## Inspiración y aviso legal

- Las mecánicas de gestión de marchas, cartas de velocidad, calor del motor, estrés, adrenalina y rebufo están inspiradas en el juego de mesa *Heat: Pedal to the Metal* (Asger Harding Granerud y Daniel Skjold Pedersen / Days of Wonder).
- Este proyecto **no tiene afiliación, patrocinio ni respaldo comercial** de los autores ni de las editoriales del juego original. No incluye logotipos comerciales ni material propietario en el despliegue web.

## Aportaciones comunitarias de circuitos (`assets/Circuitos/`)

**Mapas de circuitos creados por la comunidad, usados con permiso de sus autores solo con fines no comerciales.**

La carpeta de archivo local `assets/Circuitos/` reúne material fan-made y variantes comunitarias para referencia e impresión de circuitos clásicos:

- **Mónaco / Monte Carlo** (`Monaco.jpg`, `Circuit_Monte_Carlo_basic.jpg`, `Monaco_8_sheet_A4_v2.docx`, `track_monte_carlo_digital.zip`)
- **Suzuka** (`Suzuka.jpg`, `Suzuka_8_sheet_A4.docx`)
- **Knockhill** (`Knockhill.jpg`, `Knockhill_8_sheet_A4_V2.docx`)
- **Montjuïc** (`Montjuic_Heat_V3_CMYK_Final_proof.jpg`, `Montjuic_Heat_V3_CMYK_Final_proof.pdf`)
- **Nürburgring Süd** (`Nurburgring_SUD_HEAT_117x78_cm_V4_.jpg`, `Nurburgring_SUD_HEAT_117x78_cm_V4_.pdf`)
- **México** (`Mexico_8_sheet_A4.docx`)
- **Las Vegas** (`Las_Vegas_8_sheet_A4.docx`)

Las versiones optimizadas para web en `public/assets/tracks/` se generan a partir de los archivos originales conservando sus créditos comunitarios.

## Tableros, colores extra y piezas (`assets/`)

- **Jugador blanco** (`assets/Heat_-_White_car_player/`): tableros y cartas tabloide comunitarias para el color blanco.
- **5 colores adicionales** (`assets/Heat_pedal_to_the_metal_-_5_new_player_colors/`): tableros y cartas tabloide comunitarias en verde brillante, café, rosa, morado y turquesa, además del modelo 3D `Heat car 4.stl`.
- **Caja organizadora 3D** (`assets/HeatGearBox.stl`): modelo comunitario conservado únicamente como archivo de referencia local.

## Arte original de cartas (`assets/PROCEDENCIA.txt`)

- La ilustración base de las cartas (`assets/card-art.png`, optimizada en `public/assets/card-art.webp`) es una obra original creada específicamente para **Kill Engine** en un atlas `3 × 2` (coche rojo en desierto, azul en campiña, amarillo en curva, verde en recta, cabina al atardecer para estrés y motor caliente para calor), sin logotipos ni arte comercial de *Heat*.
- Los trazados de pista del motor de juego y los textos/valores de la interfaz son originales de esta adaptación.

## Arte original de la interfaz (`public/assets/art/`, ver `PROCEDENCIA.md`)

- Cartas (velocidad 1–4, mejoras 0 y 5, estrés, calor y reverso), fondos de tablero (desierto, campiña, bosque, costa y puerto, colinas y viñedos, aeródromo, ciudad), imagen de portada, emblema y `favicon.png` son obras originales creadas para **Kill Engine** con apoyo de generación de imágenes, sin logotipos ni arte comercial. La tabla de procedencia (herramienta, fecha y descripción de cada pieza) vive en `public/assets/art/PROCEDENCIA.md`.
- Los coches, iconos de calor y estrés, marcos de carta, partículas y animaciones se dibujan en SVG dentro de la aplicación.

## Sonido original de Kill Engine

- Los efectos de cartas, palanca, motores, neumáticos, aire y calor, y las fanfarrias de salida y meta se sintetizaron para el juego. `scripts/generate-sound.py` regenera el audio PCM de `public/assets/audio/` y sus marcas de tiempo con Python, sin muestras externas.
