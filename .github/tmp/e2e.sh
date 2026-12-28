set -e
RAIZ=$PWD; mkdir -p /tmp/e && cd /tmp/e && npm init -y >/dev/null && npm i playwright vosk-browser@0.0.8 >/dev/null 2>&1 && npx playwright install --with-deps webkit chromium >/dev/null 2>&1
cp node_modules/vosk-browser/dist/vosk.js . ; cp $RAIZ/client/public/voz/*.gz m.tar.gz
python3 - <<'J'
import re,base64
s=open('vosk.js',encoding='utf8').read()
b=[x for x in re.split(r'["\'`]',s) if len(x)>5000]
print('inicio b64',[(len(x),x[:20]) for x in b])
w=s
for x in sorted(b,key=len,reverse=True)[:1]:
    try: w=base64.b64decode(x).decode('utf8','replace')
    except Exception as e: print(e)
print('W',len(w))
k=w.find('class RecognizerWorker'); print(w[k:k+9000] if k>0 else w[-9000:])
for q in ['INITIAL_MEMORY','INITIAL_INITIAL','new WebAssembly.Memory','SharedArrayBuffer','abortOnCannotGrow','emscripten_resize_heap']:
    for m in list(re.finditer(q,w))[:3]: print('##',q,w[max(0,m.start()-120):m.start()+220].replace('\n',' '))
J
cp $RAIZ/.github/tmp/e2e.mjs . ; node e2e.mjs
