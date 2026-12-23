# Inquadrami

Prototipo WebAR: il poster inquadrato dal browser prende vita. Pagina statica, nessuna build.
Riconoscimento: MindAR (MIT). Grafica: three.js (MIT).

Voce: Piper it_IT-paola-medium (dati CC0).

## Studio etichette
- `studio/`: carica un'immagine, ritaglia le figure (SlimSAM nel browser), sceglie effetti, voce e coupon, pubblica in `/<nome>/`.
- `motore/`: motore comune a tutte le etichette pubblicate (legge `scena.json`).
- `rosso-vivo/`: etichetta di vino dimostrativa.
- `don-saro/`: etichetta dimostrativa con volto fotografico inventato che parla, pensata per una bottiglia (riconoscimento su superficie curva o piana, scelto da solo).

Volto: Realistic Vision 5.1 (CreativeML OpenRAIL-M). Animazione: LivePortrait (MIT), punti del viso MediaPipe (Apache 2.0). Voce: Kokoro im_nicola (Apache 2.0). Carattere: Abril Fatface (OFL).
