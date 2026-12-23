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

## Crea e Dedica
- `crea/`: chi parla, cosa dice, dialogo fra due immagini, finestra, particelle, premio; prova con la fotocamera e pubblicazione. Le voci nascono nel browser (Kokoro, Apache 2.0; fonemi espeak-ng, GPL-3.0, caricati da CDN). Circa 92 MB la prima volta.
- `dedica/?e=<nome>`: messaggio personale contenuto nel link (`#d=`), nessun server.
- Demo negozio (marchio e persone inventati): `borsa/`, `scarpa/` (si parlano se inquadrate insieme), `vetrina/`, `assunta/`, `saro/`, `barone/`. I coupon sono esempi.

## Strumenti professionali dello Studio
- `studio/pro.js`: stili pronti, materiali (oro, argento, rame, cristallo), musica, voci create nel browser, logo, pulsanti di contatto, video verticale, proposta.
- `proposta/#…`: pagina per il cliente con anteprima e approvazione via WhatsApp. I dati stanno nel link, nessun server.
- `motore/musica/`: quattro brani originali, sintetizzati per questo progetto.
- `studio/modelli/`: SlimSAM 77 uniform (Apache 2.0), copia locale per il ritaglio automatico.

## Effetti speciali
- `motore/fx.js` (si carica solo se la scena ha `fx`): `prodotto` (bottiglie, barattolo, lattina, scatola con l'etichetta del cliente), `acqua`, `rami`, `frammenti` (`torna` oppure `svela` con `nascosta.webp`). Riflessi e rifrazioni vengono dalla fotocamera, sul telefono.
- Demo: `cenere/` (vino inventato) e `mattonelle/`.
