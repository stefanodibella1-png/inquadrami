import json,os,shutil,sys
from PIL import Image
O=sys.argv[1]; os.makedirs(O,exist_ok=True); W,H=Image.open('atlas.webp').size
js=open('scena.js').read().replace('__ATLAS__',open('atlas.json').read()).replace('__AW__',str(W)).replace('__AH__',str(H))
tr=open('tracker.js').read().split("if (typeof module")[0]
open(O+'/index.html','w').write('<!doctype html><html lang="it"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Inquadrami</title><meta name="robots" content="noindex"><meta name="theme-color" content="#000000"><link rel="preload" href="atlas.webp" as="image" fetchpriority="high"><link rel="preload" href="vista.webp" as="image"><link rel="preload" href="target.webp" as="image"><link rel="icon" href="../ar/img/lemon.webp"><style>@font-face{font-family:Lilita;src:url(../ar/lilita.woff2)}html,body{margin:0;height:100%;background:#000;overflow:hidden;touch-action:manipulation;-webkit-tap-highlight-color:transparent}#c{position:fixed;inset:0;width:100%;height:100%;display:block}</style></head><body><canvas id="c" role="img" aria-label="Etichetta animata"></canvas><script type="text/plain" id="trk">'+tr+'</script><script>'+js+'</script></body></html>')
for f in('atlas.webp','target.webp','vista.webp'): shutil.copy(f,O)
