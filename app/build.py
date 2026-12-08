# Gera as duas versões do app a partir de app.html + engine.js:
#  - work/index.html: a que roda dentro do Claude (página publicada)
#  - jogo-ou-passo/site/index.html + sw.js: o app instalável (GitHub Pages)
import hashlib, re
import os
W=os.path.dirname(os.path.abspath(__file__))+'/'; R=os.path.normpath(W+'../site')+'/'
app=open(W+'app.html',encoding='utf-8').read(); eng=open(W+'engine.js',encoding='utf-8').read()
assert app.count('/*ENGINE*/')==1
base=app.replace('/*ENGINE*/',eng)
open('/tmp/jogo-ou-passo-claude.html','w',encoding='utf-8').write(base)
head=('<title>Jogo ou Passo?</title>\n<link rel="manifest" href="manifest.webmanifest">\n<meta name="theme-color" content="#d4371f">\n'
      '<meta name="mobile-web-app-capable" content="yes">\n<meta name="apple-mobile-web-app-capable" content="yes">\n'
      '<meta name="apple-mobile-web-app-title" content="Jogo ou Passo?">\n<meta name="apple-mobile-web-app-status-bar-style" content="default">\n'
      '<link rel="apple-touch-icon" href="icones/apple-touch-icon.png">\n<link rel="icon" type="image/png" href="icones/icone-192.png">')
assert base.count('<title>Jogo ou Passo?</title>')==1
pwa=base.replace('<title>Jogo ou Passo?</title>',head)
reg=('<script>\nif(\'serviceWorker\' in navigator&&location.protocol===\'https:\'||location.hostname===\'localhost\'||location.hostname===\'127.0.0.1\'){'
     'try{const tinha=!!navigator.serviceWorker.controller;let rec=false;navigator.serviceWorker.addEventListener(\'controllerchange\',()=>{if(tinha&&!rec){rec=true;location.reload();}});'
     'navigator.serviceWorker.register(\'sw.js\').then(r=>r.update()).catch(()=>{});}catch(e){}}\n</script>\n</body>')
assert pwa.count('</body>')==1
pwa=pwa.replace('</body>',reg)
open(R+'index.html','w',encoding='utf-8').write(pwa)
ver=hashlib.sha256((pwa+open(R+'manifest.webmanifest',encoding='utf-8').read()).encode()).hexdigest()[:10]
sw=open(W+'sw.template.js',encoding='utf-8').read().replace('__VERSAO__',ver)
open(R+'sw.js','w',encoding='utf-8').write(sw)
for i,t in enumerate(re.findall(r'<script>(.*?)</script>',pwa,re.S)): open(f'/tmp/p{i}.js','w',encoding='utf-8').write(t)
print('versão',ver,'| claude',len(base),'| pwa',len(pwa))
