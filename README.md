# Vía muerta

**01:47. Te has dormido en el último metro. Este no es tu tren.**

Juego de terror en primera persona, en 3D y en español, para el navegador.

## ▶ [Jugar ahora](https://lucasavilapena-dot.github.io/via-muerta/)

[![Vía muerta](portada.jpg)](https://lucasavilapena-dot.github.io/via-muerta/)

Se juega en el ordenador o en el móvil, sin instalar nada. Pesa unos 27 MB, así que la primera carga puede tardar un poco. Mejor con auriculares y a oscuras.

> **Aviso:** terror intenso, con sustos fuertes, gritos y luces que parpadean. No es para niños ni para personas con epilepsia fotosensible. En Opciones se pueden quitar los destellos y suavizar los sustos.

## De qué va

Te despiertas en el último coche de un metro que ya no debería estar circulando. Hay que llegar a la cabina y tirar del freno.

- **Hazte el dormido.** Cuando pase el revisor, siéntate y cierra los ojos. No los abras mientras le oigas respirar.
- **Mira los cristales.** Hay algo en el tren que solo se ve reflejado.
- **No molestes a los viajeros.** Duermen. Casi todos.
- **Correr no te libra.** Los sustos te encuentran igual.
- **Tres finales.**

## Controles

| Acción | Teclado y ratón | Móvil |
|---|---|---|
| Andar | WASD | Palanca de la izquierda |
| Mirar | Ratón | Arrastra por la derecha |
| Usar | E | Usar |
| Cerrar los ojos | Espacio (mantener) | Ojos |
| Correr | Mayús | Empuja la palanca a fondo |
| Linterna | F | Luz |
| Pausa | P | Pausa |

## Privacidad

No se envía nada a ningún sitio. Los ajustes y el coche por el que vas se guardan en tu navegador.

## Archivos

- `index.html`, `estilo.css` y `juego.js`: la página y el motor del juego.
- `guion.js` y `sustos.js`: lo que pasa en cada coche.
- `gente.js`, `mundo.js`, `luz.js`, `son.js`, `cine.js` y `reparto.js`: personajes, vagones, luz, sonido y escenas.
- `gente/`, `mapa/`, `tex/` y `son/`: modelos, luz calculada, texturas y sonidos.

No hay que compilar nada. Para probarlo en tu ordenador: `python3 -m http.server` dentro de la carpeta y abre `http://localhost:8000`.

Las licencias de terceros están en [LICENCIAS.txt](LICENCIAS.txt).
