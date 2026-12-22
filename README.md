# Inquadrami

Prototipo WebAR: il poster inquadrato dal browser prende vita. Pagina statica, nessuna build.
Riconoscimento: MindAR (MIT). Grafica: three.js (MIT).

Voce: Piper it_IT-paola-medium (dati CC0).

## Studio etichette
- `studio/`: carica un'immagine, ritaglia le figure (SlimSAM nel browser), sceglie effetti, voce e coupon, pubblica in `/<nome>/`.
- `motore/`: motore comune a tutte le etichette pubblicate (legge `scena.json`).
- `rosso-vivo/`: etichetta di vino dimostrativa.
