# Inquadrami

Prototipo WebAR: il poster inquadrato dal browser prende vita. Pagina statica, nessuna build.
Riconoscimento: MindAR (MIT). Grafica: three.js (MIT).

Voce: Piper it_IT-paola-medium (dati CC0).

## Studio etichette
- `studio/`: carica un'immagine, ritaglia le figure (SlimSAM nel browser), sceglie effetti, voce e coupon, pubblica in `/<nome>/`.
- `motore/`: motore comune a tutte le etichette pubblicate (legge `scena.json`).
- `rosso-vivo/`: etichetta di vino dimostrativa.
- `don-saro/`: etichetta dimostrativa con ritratto che parla (personaggio inventato) e QR stampato nel disegno.

Volto: MediaPipe Face Landmarker (Apache 2.0). Voce di Don Saro: Piper it_IT-riccardo-x_low (dati M-AILABS).
