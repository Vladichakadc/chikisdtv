mkdir -p /tmp/t/m /tmp/v; cp .github/tmp/voz.js /tmp/t; cd /tmp/t; npm init -y >/dev/null; npm i sherpa-onnx-node 2>&1 | tail -2; which ffmpeg || (sudo apt-get install -y ffmpeg >/dev/null 2>&1)
echo LISTO; ls node_modules | head; node -p "require('sherpa-onnx-node/package.json').version+' '+require('sherpa-onnx-node/package.json').license"
gh api repos/k2-fsa/sherpa-onnx/releases/tags/tts-models --paginate --jq '.assets[]|select(.name|test("piper-es_|kokoro|supertonic|es-"))|[.name,.size]|@tsv' | head -60
for m in vits-piper-es_MX-claude-high vits-piper-es_MX-ald-medium vits-piper-es_AR-daniela-high kokoro-multi-lang-v1_0 kokoro-int8-multi-lang-v1_0; do curl -sfL https://github.com/k2-fsa/sherpa-onnx/releases/download/tts-models/$m.tar.bz2 | tar xj -C m || echo falta $m; done
for d in m/*; do echo "== $d"; cat $d/MODEL_CARD 2>/dev/null | head -20; done; nproc
node voz.js 2>&1 | tail -20
for f in /tmp/v/*.mp3; do echo "AUDIO $(basename $f) $(base64 -w0 $f)"; done; echo FIN
