#!/usr/bin/env sh
set -eu

REPO="cesarpadula6-cloud/astral-ai-system"
API_URL="https://api.github.com/repos/${REPO}/releases/latest"

printf "\n==========================================\n"
printf "   ASTRAL AI SYSTEM — INSTALADOR CLI\n"
printf "==========================================\n\n"

OS="$(uname -s)"
ARCH="$(uname -m)"

printf "Sistema detectado: %s (%s)\n" "$OS" "$ARCH"
printf "Buscando última versão em %s...\n" "$REPO"

RELEASE_JSON="$(curl -fsSL -H "User-Agent: Astral-AI-Install-Script" "$API_URL")"
TAG="$(printf "%s" "$RELEASE_JSON" | grep -o '"tag_name":[[:space:]]*"[^"]*"' | head -n 1 | cut -d'"' -f4)"
printf "Versão encontrada: %s\n\n" "${TAG:-latest}"

BIN_DIR="${HOME}/.local/bin"
mkdir -p "$BIN_DIR"

if [ "$OS" = "Linux" ]; then
  APPIMAGE_URL="$(printf "%s" "$RELEASE_JSON" | grep -o '"browser_download_url":[[:space:]]*"[^"]*\.AppImage"' | head -n 1 | cut -d'"' -f4)"
  if [ -z "$APPIMAGE_URL" ]; then
    printf "Erro: nenhum arquivo .AppImage encontrado na release.\n" >&2
    exit 1
  fi

  APP_PATH="${BIN_DIR}/Astral-AI-System.AppImage"
  printf "Baixando %s...\n" "$APPIMAGE_URL"
  curl -fL --progress-bar -o "$APP_PATH" "$APPIMAGE_URL"
  chmod +x "$APP_PATH"

  # Comando CLI: astral-ai
  CMD_PATH="${BIN_DIR}/astral-ai"
  cat > "$CMD_PATH" <<EOF
#!/usr/bin/env sh
exec "${APP_PATH}" "\$@"
EOF
  chmod +x "$CMD_PATH"

  # Atalho no menu de aplicativos
  APPS_DIR="${HOME}/.local/share/applications"
  mkdir -p "$APPS_DIR"
  cat > "${APPS_DIR}/astral-ai-system.desktop" <<EOF
[Desktop Entry]
Type=Application
Name=Astral AI System
Comment=Open-source 7-agent sequential AI orchestrator
Exec=${APP_PATH}
Terminal=false
Categories=Development;Utility;
EOF

  printf "\nAstral AI System instalado com sucesso!\n"
  printf "  Comando:  %s\n" "$CMD_PATH"
  printf "  AppImage: %s\n" "$APP_PATH"

elif [ "$OS" = "Darwin" ]; then
  if [ "$ARCH" = "arm64" ] || [ "$ARCH" = "aarch64" ]; then
    SUFFIX="_aarch64.dmg"
  else
    SUFFIX="_x64.dmg"
  fi

  DMG_URL="$(printf "%s" "$RELEASE_JSON" | grep -o "\"browser_download_url\":[[:space:]]*\"[^\"]*${SUFFIX}\"" | head -n 1 | cut -d'"' -f4)"
  if [ -z "$DMG_URL" ]; then
    DMG_URL="$(printf "%s" "$RELEASE_JSON" | grep -o '"browser_download_url":[[:space:]]*"[^"]*\.dmg"' | head -n 1 | cut -d'"' -f4)"
  fi
  if [ -z "$DMG_URL" ]; then
    printf "Erro: nenhum arquivo .dmg encontrado na release.\n" >&2
    exit 1
  fi

  TMP_DMG="/tmp/Astral-AI-System.dmg"
  MOUNT_DIR="/tmp/astral-ai-dmg-mount"
  mkdir -p "$MOUNT_DIR"

  printf "Baixando %s...\n" "$DMG_URL"
  curl -fL --progress-bar -o "$TMP_DMG" "$DMG_URL"

  hdiutil attach "$TMP_DMG" -mountpoint "$MOUNT_DIR" -nobrowse -quiet
  TARGET_DIR="/Applications"
  if [ ! -w "$TARGET_DIR" ]; then
    TARGET_DIR="${HOME}/Applications"
    mkdir -p "$TARGET_DIR"
  fi

  rm -rf "${TARGET_DIR}/Astral AI System.app"
  cp -R "${MOUNT_DIR}/Astral AI System.app" "${TARGET_DIR}/Astral AI System.app"
  hdiutil detach "$MOUNT_DIR" -quiet || true
  rm -f "$TMP_DMG"

  # Comando CLI: astral-ai
  CMD_PATH="${BIN_DIR}/astral-ai"
  cat > "$CMD_PATH" <<EOF
#!/usr/bin/env sh
open -a "${TARGET_DIR}/Astral AI System.app" "\$@"
EOF
  chmod +x "$CMD_PATH"

  printf "\nAstral AI System instalado com sucesso em %s/Astral AI System.app!\n" "$TARGET_DIR"
  printf "  Comando: %s\n" "$CMD_PATH"
else
  printf "Sistema não suportado por install.sh (%s). No Windows, use install.ps1 no PowerShell.\n" "$OS" >&2
  exit 1
fi

case ":${PATH}:" in
  *":${BIN_DIR}:"*)
    printf "\nPara executar agora, digite:\n  astral-ai\n\n"
    ;;
  *)
    printf "\nAdicione %s ao seu PATH (ex: ~/.bashrc ou ~/.zshrc):\n" "$BIN_DIR"
    printf "  export PATH=\"\$HOME/.local/bin:\$PATH\"\n"
    printf "\nOu execute diretamente:\n  %s/astral-ai\n\n" "$BIN_DIR"
    ;;
esac
