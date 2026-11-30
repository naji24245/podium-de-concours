#!/usr/bin/env bash
# Démarre une pile Supabase locale avec le schéma et le seed de backend/, SANS modifier
# backend/ : le dossier de travail de la CLI est frontend/.supabase-local (ignoré par git),
# avec des liens symboliques vers backend/supabase/migrations et seed.sql.
# Écrit ensuite les clés locales dans frontend/.env.local.
#
#   scripts/supabase-local.sh          # démarre (si besoin), réinitialise la base, écrit .env.local
#   scripts/supabase-local.sh stop     # arrête la pile
set -euo pipefail

FRONT="$(cd "$(dirname "$0")/.." && pwd)"
BACKEND="$(cd "$FRONT/../backend/supabase" && pwd)"
WORK="$FRONT/.supabase-local"
SB=(npx --yes supabase@3.4.0)

if [[ "${1:-}" == "stop" ]]; then
  "${SB[@]}" stop --workdir "$WORK"
  exit 0
fi

if ! docker info >/dev/null 2>&1; then
  echo "Docker ne répond pas. Démarrez-le : sudo systemctl start docker" >&2
  exit 1
fi

mkdir -p "$WORK"
if [[ ! -d "$WORK/supabase" ]]; then
  "${SB[@]}" init --workdir "$WORK"
fi
# Le schéma et le seed restent ceux de backend/ (liens, aucune copie).
rm -rf "$WORK/supabase/migrations"
ln -sfn "$BACKEND/migrations" "$WORK/supabase/migrations"
ln -sfn "$BACKEND/seed.sql" "$WORK/supabase/seed.sql"

# Services inutiles au frontend exclus pour démarrer plus vite.
"${SB[@]}" start --workdir "$WORK" -x studio,imgproxy,mailpit,edge-runtime,logflare,vector,storage-api,supavisor
"${SB[@]}" db reset --workdir "$WORK"

STATUS="$("${SB[@]}" status --workdir "$WORK" -o env)"
get() { grep -E "^$1=" <<<"$STATUS" | head -1 | cut -d= -f2- | tr -d '"'; }
URL="$(get API_URL)"
ANON="$(get ANON_KEY)"
SERVICE="$(get SERVICE_ROLE_KEY)"
if [[ -z "$URL" || -z "$ANON" || -z "$SERVICE" ]]; then
  echo "Clés introuvables dans « supabase status » :" >&2
  echo "$STATUS" >&2
  exit 1
fi

ENV_FILE="$FRONT/.env.local"
ADMIN="$( [[ -f "$ENV_FILE" ]] && grep -E '^ADMIN_PASSWORD=.+' "$ENV_FILE" | cut -d= -f2- || true )"
ADMIN="${ADMIN:-$(openssl rand -base64 18 | tr -d '/+=')}"
cat > "$ENV_FILE" <<ENV
# Généré par scripts/supabase-local.sh (pile Supabase LOCALE). Ne pas commiter.
NEXT_PUBLIC_SUPABASE_URL=$URL
NEXT_PUBLIC_SUPABASE_ANON_KEY=$ANON
SUPABASE_SERVICE_ROLE_KEY=$SERVICE
ADMIN_PASSWORD=$ADMIN
ENV
echo "Supabase local prêt sur $URL. Clés écrites dans frontend/.env.local."
