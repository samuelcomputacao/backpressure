#!/usr/bin/env bash
set -euo pipefail

cd "$(dirname "$0")"

echo "==> Instalando dependências (app-react)"
(cd app-react && yarn install --frozen-lockfile)

echo "==> Rodando testes"
(cd app-react && yarn test)

echo "==> Gerando bundle single-file"
(cd app-react && yarn build)

HTML="app-react/dist/index.html"

echo "==> Inlinando favicon no HTML"
node -e '
const fs = require("fs");
const path = "app-react/dist";
const htmlPath = "app-react/dist/index.html";
const icone = fs.readdirSync(path).find((f) => /^icon-.*\.png$/.test(f));
if (icone) {
  const base64 = fs.readFileSync(`${path}/${icone}`).toString("base64");
  const html = fs
    .readFileSync(htmlPath, "utf8")
    .replace(/(?:\/)?icon-[A-Za-z0-9_-]+\.png/, `data:image/png;base64,${base64}`);
  fs.writeFileSync(htmlPath, html);
  console.log(`    favicon ${icone} embutido como data URI`);
} else {
  console.log("    nenhum favicon externo encontrado");
}
'

cp "$HTML" backpressure.html

echo "==> Pronto: $(pwd)/backpressure.html ($(du -h backpressure.html | cut -f1))"
echo "    Abra com duplo clique no navegador (funciona offline, via file://)."
echo "    Padrão 0,5× (lento, fácil de acompanhar). Mais rápido: ?velocidade=1 | 2 | 4"
