# Formato del estilo (JSON)

```json
{
  "nombre": "texto libre",
  "bpm": 120,
  "tonalidad": "A",            // C, D, Eb, F#, ...
  "modo": "menor",             // mayor | menor | dorica | mixolidia
  "progresion": ["i", "VI", "III", "VII"],  // grados romanos; la calidad sale sola
  "compasesPorAcorde": 1,
  "instrumentos": {
    "pad":     { "onda": "sierra", "octava": 0, "vol": 0.04, "brillo": 0.35, "ataque": 0.6 },
    "arpegio": { "onda": "pulso25", "octava": 1, "vol": 0.08, "cada": 1 },
    "bajo":    { "onda": "triangular", "octava": -1, "vol": 0.3, "cada": 2, "quintas": true },
    "melodia": { "onda": "suave", "octava": 1, "vol": 0.16, "largo": 1.6 }
  },
  "motivo": [3, null, 2, null, 1, null, 2, 0],   // grados del acorde, en semicorcheas
  "bateria": { "patron": "cuatro", "vol": 1, "brillo": 0.85 },
  "acentos": { "cortes": true, "subida": 0.14, "platillo": 0.18 },
  "secciones": [ { "segundos": 5, "capas": ["arpegio"] } ],
  "efectos": [ { "tipo": "moneda", "seccion": 4, "desde": 0.25 } ],
  "final": { "segundos": 1.2 }
}
```

(Los comentarios son explicativos: el JSON real no los lleva.)

- **Ondas:** `cuadrada`, `pulso25`, `pulso12` (más finas y nasales),
  `triangular`, `sierra` (brillante, para pads con `brillo` bajo), `seno`
  (limpio, tipo piano eléctrico o campana), `suave` (triangular + cuadrada).
- **Comunes a todo instrumento:** `vol`, `pan` (-1 a 1), `brillo` (0 a 1),
  `ataque`, `caida`, `decaimiento` (0 = sostenido).
- **Capas por sección:** `pad`, `arpegio`, `bajo`, `melodia`, `bateria`,
  `bombo` (sólo bombo en negras, para crecer antes de la base).
- **Baterías:** `cuatro` (bombo en cada tiempo, electrónica y 8 bits),
  `backbeat` (pop/rock), `hiphop`, `lento`, `ninguna`.
- **Efectos:** `moneda` (ítem de juego), `campana` (arranque institucional),
  `golpe` (bombo + platillo, para un remate).

## Recetas

| Estilo | bpm | modo y progresión | ondas | batería |
|---|---|---|---|---|
| 8 bits / gaming | 115-130 | menor, i VI III VII | pulso25 arpegio, suave melodía, triangular bajo | cuatro |
| Institucional luminoso | 90-100 | mayor, I V vi IV | sierra pad (brillo 0,35), seno arpegio y melodía | lento, vol 0,6 |
| Lo-fi | 75-85 | dorica, i IV i VII | triangular pad y melodía con brillo 0,3-0,4 | hiphop, brillo 0,4 |
| Electrónica enérgica | 124-128 | menor, i VII VI VII | sierra pad, pulso12 arpegio | cuatro, vol 1 |
| Épica / inspiradora | 70-90 | menor, i VI III VII, 2 compases por acorde | sierra pad grave, seno melodía larga | lento + golpes en los cortes |
| Pop alegre | 100-115 | mayor, I vi IV V | cuadrada arpegio con brillo 0,6, suave melodía | backbeat |

Para que una melodía no suene genérica: alternar grados que suben y bajan
(`3, 2, 1, 2, 0`), dejar silencios (`null`) y repetir el motivo cada dos
compases. Para que no canse: en los bloques con mucho texto, sin melodía.
