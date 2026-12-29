mkdir -p /tmp/t/m /tmp/v; cp .github/tmp/voz.js /tmp/t; cd /tmp/t; npm init -y >/dev/null; npm i sherpa-onnx-node@1 2>&1 | tail -2; which ffmpeg || (sudo apt-get install -y ffmpeg >/dev/null 2>&1)
echo LISTO; ls node_modules | head; node -p "require('sherpa-onnx-node/package.json').version+' '+require('sherpa-onnx-node/package.json').license"
for m in vits-piper-es_MX-claude-high vits-piper-es_MX-ald-medium vits-piper-es_AR-daniela-high kokoro-multi-lang-v1_0 sherpa-onnx-supertonic-3-tts-int8-2026-05-11; do curl -sfL https://github.com/k2-fsa/sherpa-onnx/releases/download/tts-models/$m.tar.bz2 | tar xj -C m || echo falta $m; done
for d in m/*; do echo "== $d"; ls $d | head -20 | tr '\n' ' '; grep -il license $d/* 2>/dev/null; head -12 $d/LICENSE 2>/dev/null; done; nproc
grep -n -A22 -i supertonic node_modules/sherpa-onnx-node/*.js | head -40; node voz.js 2>&1 | tail -20
for f in /tmp/v/*.mp3; do echo "AUDIO $(basename $f) $(base64 -w0 $f)"; done; echo FIN
