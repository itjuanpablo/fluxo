#!/usr/bin/env bash
# Monta o Fluxo.app e o Fluxo-<versão>-<arquitetura>.dmg, para instalar sem
# Terminal e sem Node.
#
#   bash scripts/mac/montar-app.sh            # Mac com chip Apple (arm64)
#   bash scripts/mac/montar-app.sh x64        # Mac com processador Intel
#
# O resultado fica em dist/. Tudo é compilado numa cópia temporária: `next build`
# na pasta do projeto derrubaria o Fluxo que estiver aberto a partir dela.
#
# ASSINATURA: sem conta de desenvolvedor da Apple, o app sai com assinatura local
# e o macOS avisa quem baixar. Com a conta, informe a identidade:
#   FLUXO_ASSINATURA="Developer ID Application: Nome (ID)" bash scripts/mac/montar-app.sh
set -euo pipefail

ARQ="${1:-arm64}"
NODE_VERSAO="24.24.0"
MACOS_MIN="13.5"
# Somas oficiais: https://nodejs.org/dist/v24.24.0/SHASUMS256.txt
# Ao trocar a versão do Node, troque as duas.
case "$ARQ" in
  arm64) SWIFT_ARQ=arm64;  NODE_SHA="a729e07b7a04780eaf657544ab0a6d6c25a64a06f835cbc4caf50d9fe4126e14" ;;
  x64)   SWIFT_ARQ=x86_64; NODE_SHA="584e8ea7a28ae61bd74d550c23883026b6febf7c0def35588a0ff62128875272" ;;
  *) echo "✗ Arquitetura desconhecida: $ARQ (use arm64 ou x64)"; exit 1 ;;
esac
[ "$(uname)" = "Darwin" ] || { echo "✗ Este script só roda no macOS."; exit 1; }
command -v swiftc >/dev/null || { echo "✗ Falta o compilador. Rode: xcode-select --install"; exit 1; }

cd "$(dirname "${BASH_SOURCE[0]}")/../.."
PROJETO="$PWD"
VERSAO=$(node -p "require('./package.json').version")
TRAB=$(mktemp -d "${TMPDIR:-/tmp}/fluxo-app.XXXXXX")
trap 'rm -rf "${TRAB:?}"' EXIT
APP="$TRAB/dmg/Fluxo.app"
REC="$APP/Contents/Resources"
mkdir -p "$APP/Contents/MacOS" "$REC" "$TRAB/src" "$PROJETO/dist"

echo "→ Fluxo $VERSAO para $ARQ"

echo "→ Compilando o lançador…"
swiftc -O -swift-version 5 -target "$SWIFT_ARQ-apple-macos$MACOS_MIN" \
  "$PROJETO"/scripts/mac/*.swift -o "$APP/Contents/MacOS/Fluxo"

echo "→ Node $NODE_VERSAO"
if [ -n "${FLUXO_NODE_TESTE:-}" ]; then
  echo "  ⚠️  usando $FLUXO_NODE_TESTE: serve só para testar NESTE Mac"
  printf '#!/bin/sh\nexec "%s" "$@"\n' "$FLUXO_NODE_TESTE" > "$REC/node"
else
  PACOTE="node-v$NODE_VERSAO-darwin-$ARQ"
  CACHE="$HOME/Library/Caches/fluxo-montagem"
  mkdir -p "$CACHE"
  confere() { echo "$NODE_SHA  $CACHE/$PACOTE.tar.gz" | shasum -a 256 -c - >/dev/null 2>&1; }
  confere || curl -fL --progress-bar "https://nodejs.org/dist/v$NODE_VERSAO/$PACOTE.tar.gz" -o "$CACHE/$PACOTE.tar.gz"
  confere || { rm -f "${CACHE:?}/${PACOTE:?}.tar.gz"; echo "✗ O Node baixado não confere com a soma oficial."; exit 1; }
  tar xzf "$CACHE/$PACOTE.tar.gz" -C "$TRAB" "$PACOTE/bin/node" "$PACOTE/LICENSE"
  cp "$TRAB/$PACOTE/bin/node" "$REC/node"
  cp "$TRAB/$PACOTE/LICENSE" "$REC/LICENSE-node.txt"
fi
chmod 755 "$REC/node"

echo "→ Compilando o app…"
# Só o que o git conhece: data/, .env.local e extratos soltos ficam de fora.
# O `if` pula arquivo apagado e ainda não commitado, que o git segue listando.
git ls-files -co --exclude-standard -z \
  | while IFS= read -r -d '' f; do if [ -e "$f" ]; then printf '%s\0' "$f"; fi; done \
  | tar cf - --null -T - | tar xf - -C "$TRAB/src"
(
  cd "$TRAB/src"
  npm ci --no-audit --no-fund --silent
  FLUXO_EMPACOTAR=1 NEXT_TELEMETRY_DISABLED=1 npm run build > "$TRAB/build.log" 2>&1 \
    || { tail -n 30 "$TRAB/build.log"; exit 1; }
)
cp -R "$TRAB/src/.next/standalone" "$REC/app"
cp -R "$TRAB/src/.next/static" "$REC/app/.next/static"
cp -R "$TRAB/src/public" "$REC/app/public"
cp "$PROJETO/scripts/mac/inicio.mjs" "$PROJETO/scripts/mac/trazer-dados.mjs" "$PROJETO/scripts/mac/atualizar-app.mjs" "$REC/"
cp "$PROJETO/scripts/mac/barra.svg" "$REC/"
cp "$PROJETO/LICENSE" "$REC/LICENSE-fluxo.txt"

mkdir "$TRAB/Fluxo.iconset"
sips -s format png -Z 1024 "$PROJETO/app/icon.svg" --out "$TRAB/icon.svg.png" >/dev/null
for t in 16 32 128 256 512; do
  sips -z $t $t "$TRAB/icon.svg.png" --out "$TRAB/Fluxo.iconset/icon_${t}x${t}.png" >/dev/null
  sips -z $((t*2)) $((t*2)) "$TRAB/icon.svg.png" --out "$TRAB/Fluxo.iconset/icon_${t}x${t}@2x.png" >/dev/null
done
iconutil -c icns "$TRAB/Fluxo.iconset" -o "$REC/Fluxo.icns"

cat > "$APP/Contents/Info.plist" <<PLIST
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0"><dict>
  <key>CFBundleName</key><string>Fluxo</string>
  <key>CFBundleIdentifier</key><string>com.fluxo.app</string>
  <key>CFBundleExecutable</key><string>Fluxo</string>
  <key>CFBundleIconFile</key><string>Fluxo</string>
  <key>CFBundlePackageType</key><string>APPL</string>
  <key>CFBundleShortVersionString</key><string>$VERSAO</string>
  <key>CFBundleVersion</key><string>$VERSAO</string>
  <key>LSMinimumSystemVersion</key><string>$MACOS_MIN</string>
  <key>LSUIElement</key><true/>
  <key>NSDocumentsFolderUsageDescription</key><string>Para copiar os dados do Fluxo que você já usa. / Para copiar los datos del Fluxo que ya usas.</string>
  <key>NSDesktopFolderUsageDescription</key><string>Para copiar os dados do Fluxo que você já usa. / Para copiar los datos del Fluxo que ya usas.</string>
  <key>NSDownloadsFolderUsageDescription</key><string>Para copiar os dados do Fluxo que você já usa. / Para copiar los datos del Fluxo que ya usas.</string>
  <key>NSFileProviderDomainUsageDescription</key><string>Para guardar o backup criptografado na sua nuvem. / Para guardar la copia cifrada en tu nube.</string>
  <key>NSRemovableVolumesUsageDescription</key><string>Para guardar o backup criptografado no disco que você escolheu. / Para guardar la copia cifrada en el disco que elegiste.</string>
  <key>NSHighResolutionCapable</key><true/>
</dict></plist>
PLIST
plutil -lint "$APP/Contents/Info.plist" >/dev/null

echo "→ Conferindo que nada pessoal entrou…"
SUSPEITO=$(find "$APP" -not -path '*/node_modules/*' \( -name '*.db' -o -name '*.db-wal' -o -name '*.ofx' \
  -o -name '*.pdf' -o -name '*.csv' -o -name '.env*' -o -path '*/app/data' \) -print)
[ -z "$SUSPEITO" ] || { echo "✗ ABORTADO, isto não deveria estar no app:"; echo "$SUSPEITO"; exit 1; }

echo "→ Assinando…"
if [ -n "${FLUXO_ASSINATURA:-}" ]; then
  # O Node compila JavaScript em memória; sem estas permissões ele não abre com
  # a proteção que a Apple exige para notarizar.
  cat > "$TRAB/node.plist" <<PLIST
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0"><dict>
  <key>com.apple.security.cs.allow-jit</key><true/>
  <key>com.apple.security.cs.allow-unsigned-executable-memory</key><true/>
</dict></plist>
PLIST
  codesign --force --options runtime --timestamp --entitlements "$TRAB/node.plist" -s "$FLUXO_ASSINATURA" "$REC/node"
  codesign --force --options runtime --timestamp -s "$FLUXO_ASSINATURA" "$APP"
else
  codesign --force -s - "$REC/node"
  codesign --force -s - "$APP"
fi
codesign --verify --deep --strict "$APP"

ln -s /Applications "$TRAB/dmg/Applications"
DMG="$PROJETO/dist/Fluxo-$VERSAO-$ARQ.dmg"
# -ov: substitui o .dmg da mesma versão, se houver. O hdiutil às vezes falha uma
# vez e funciona na seguinte, daí a repetição.
for TENTATIVA in 1 2 3; do
  hdiutil create -quiet -ov -volname "Fluxo $VERSAO" -srcfolder "$TRAB/dmg" -format UDZO "$DMG" && break
  [ "$TENTATIVA" -lt 3 ] || { echo "✗ Não consegui gerar o .dmg."; exit 1; }
  sleep 3
done
echo "✅ $DMG ($(du -h "$DMG" | cut -f1 | tr -d ' '))"
[ -n "${FLUXO_ASSINATURA:-}" ] || echo "⚠️  Sem assinatura da Apple: quem baixar verá um aviso de segurança."
