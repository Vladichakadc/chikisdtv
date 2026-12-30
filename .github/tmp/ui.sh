npm install --prefix server --no-audit --no-fund 2>&1 | tail -1; npm install --prefix client --no-audit --no-fund 2>&1 | tail -1
(cd client && npx vite build 2>&1 | tail -25 | sed "s,^,RESP build ,")
mkdir -p /tmp/e && cp .github/tmp/ui.mjs /tmp/e; (cd server; TZ=America/Bogota JWT_SECRET=prueba-ci DATABASE_PATH=/tmp/e/db.sqlite PORT=4000 node server.js > /tmp/e/srv.log 2>&1 &) ; sleep 8
(cp .github/tmp/datos.js /tmp/e/; cd server; TZ=America/Bogota DATABASE_PATH=/tmp/e/db.sqlite node /tmp/e/datos.js)
cd /tmp/e; npm init -y >/dev/null; npm i playwright >/dev/null 2>&1; npx playwright install --with-deps webkit >/dev/null 2>&1; npx playwright install --with-deps webkit >/dev/null 2>&1; npx playwright install --with-deps webkit >/dev/null 2>&1; npx playwright install --with-deps webkit >/dev/null 2>&1; npx playwright install --with-deps webkit >/dev/null 2>&1; echo LISTO; timeout 1000 node ui.mjs; grep -iE "error|ASISTENTE|VOZ" /tmp/e/srv.log | head; echo FIN
