set -e
RAIZ=$PWD; D=client/public/voz; F=$D/vosk-model-small-es-0.42.tar.gz
if [ ! -f $F ]; then
  mkdir -p $D; (cd /tmp && curl -sL -o m.zip https://alphacephei.com/vosk/models/vosk-model-small-es-0.42.zip && unzip -q m.zip && tar --sort=name --mtime=2022-01-01 --owner=0 --group=0 -cf - vosk-model-small-es-0.42 | gzip -9n > m.tar.gz)
  cp /tmp/m.tar.gz $F; sha256sum /tmp/m.zip $F; ls -la $F
  git config user.name Claude; git config user.email noreply@anthropic.com; git add $F; git commit -qm "Modelo de voz en español (Vosk small es 0.42, Apache 2.0)"; git push -q origin HEAD:feat/microfono-chrome && echo MODELO_SUBIDO
fi
npm install --prefix server --no-audit --no-fund 2>&1 | tail -1; npm install --prefix client --no-audit --no-fund 2>&1 | tail -1
(cd client && npx vite build 2>&1 | tail -25)
sudo apt-get update -q >/dev/null 2>&1; sudo apt-get install -y -q ffmpeg pulseaudio pulseaudio-utils >/dev/null 2>&1; pip install -q piper-tts 2>&1 | tail -1
mkdir -p /tmp/e && cd /tmp/e && npm init -y >/dev/null && npm i playwright >/dev/null 2>&1 && (timeout 150 npx playwright install --with-deps webkit chromium || timeout 200 npx playwright install --with-deps webkit chromium) >/dev/null 2>&1
python3 -m piper.download_voices es_MX-claude-high es_MX-ald-medium 2>/dev/null
i=0; while read -r l; do i=$((i+1)); for v in *.onnx; do echo "$l" | python3 -m piper -m $v -f b.wav 2>/dev/null; ffmpeg -loglevel error -y -i b.wav -af "adelay=600,apad=pad_dur=4" -ar 44100 -ac 1 p_${i}_${v%.onnx}.wav; done; done <<'Q'
¿Quién vence esta semana?
Registra falla sin señal en la cuenta eme uno.
¿Cuánto debe María Pérez?
¿Cuánto vendí este mes?
Ficha de Carolina Hernández.
Compara noviembre con octubre.
Q
pulseaudio -D --exit-idle-time=-1 && pactl load-module module-null-sink sink_name=x && pactl set-default-sink x || true
cd $RAIZ/server; JWT_SECRET=prueba-ci DATABASE_PATH=/tmp/e/db.sqlite PORT=4000 node server.js > /tmp/e/srv.log 2>&1 & sleep 8; tail -3 /tmp/e/srv.log
(cd $RAIZ && git fetch -q --depth 1 origin main && git worktree add -q /tmp/pub FETCH_HEAD && cp -r client/node_modules /tmp/pub/client/ && cp -r server/node_modules /tmp/pub/server/ && cd /tmp/pub/client && npx vite build >/dev/null 2>&1; cd /tmp/pub/server; JWT_SECRET=prueba-ci DATABASE_PATH=/tmp/e/db2.sqlite PORT=4001 node server.js > /tmp/e/srv2.log 2>&1 &) ; sleep 12
cp $RAIZ/.github/tmp/e2e.mjs /tmp/e/; cd /tmp/e; timeout 420 node e2e.mjs
