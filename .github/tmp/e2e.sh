set -e
RAIZ=$PWD; mkdir -p /tmp/e && cd /tmp/e && npm init -y >/dev/null && npm i playwright vosk-browser@0.0.8 >/dev/null 2>&1 && npx playwright install --with-deps webkit chromium >/dev/null 2>&1
cp node_modules/vosk-browser/dist/vosk.js . ; cp $RAIZ/client/public/voz/*.gz m.tar.gz
node - <<'J'
const s=require('fs').readFileSync('vosk.js','utf8');console.log('inicio',s.slice(0,300));const b=[...s.matchAll(/'([A-Za-z0-9+\/=]{5000,})'/g)].map(m=>m[1]).concat([...s.matchAll(/"([A-Za-z0-9+\/=]{5000,})"/g)].map(m=>m[1]));console.log('b64',b.map(x=>x.length))
const w=Buffer.from(b.sort((a,c)=>c.length-a.length)[0]||'','base64').toString('utf8');const i=w.search(/class RecognizerWorker|IDBFS\s*,|syncfs\(true/);console.log('W',w.length,i);
const k=w.indexOf('class RecognizerWorker');console.log(w.slice(k>0?k:Math.max(0,i-3000),(k>0?k:i)+9000));for(const q of ['INITIAL_MEMORY','maximum','TOTAL_MEMORY'])for(const m of [...w.matchAll(new RegExp('.{80}'+q+'.{160}','g'))].slice(0,4))console.log(q,m[0])
J
cp $RAIZ/.github/tmp/e2e.mjs . ; node e2e.mjs
