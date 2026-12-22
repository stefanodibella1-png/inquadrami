# strati che esistono solo nella stampa: fumo fermo, "zzz", ombra del limone
import re,json,sys
sys.path.insert(0,'../build'); src=open('../build/art.py').read().split("json.dump(")[0]; ns={}; exec(src,ns)
from playwright.sync_api import sync_playwright
font=open('../build/font.css').read()
L={'smoke':(ns['smoke'](),(420,60,260,330)),'zzz':(ns['hero'](['zzz']),(280,990,120,120)),'hsh':(ns['hero'](['shadow']),(90,1335,220,45))}
with sync_playwright() as p:
    b=p.chromium.launch()
    for k,(s,(x,y,w,h)) in L.items():
        W,H=round(w*1.4),round(h*1.4); pg=b.new_page(viewport={'width':W,'height':H}); pg.set_content(f'<style>{font}*{{margin:0}}html,body{{background:transparent}}svg{{display:block}}</style><svg xmlns="http://www.w3.org/2000/svg" width="{W}" height="{H}" viewBox="{x} {y} {w} {h}">{s}</svg>'); pg.evaluate("document.fonts.ready"); pg.wait_for_timeout(100); pg.screenshot(path=f'x_{k}.png',omit_background=True)
json.dump({k:v[1] for k,v in L.items()},open('extra.json','w'))
