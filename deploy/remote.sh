#!/bin/sh
# Runs on the VPS, started by deploy.ps1. Touches only this game's own stack, folder and nginx rule.
# Arguments: <upload folder> <nginx conf folder> <public_html> <owner>
set -e
UP="$1"; CONFDIR="$2"; WEBROOT="$3"; OWNER="$4"
STACK=/opt/stacks/the-other-wake
cd "$UP"

mkdir -p "$STACK/app"
find "$STACK/app" -mindepth 1 -delete
tar -xzf app.tar.gz -C "$STACK/app" --no-same-owner
cp compose.yaml "$STACK/compose.yaml"
(cd "$STACK" && docker compose up -d --force-recreate)

echo '-- Waiting for the server'
ok=0
for i in $(seq 1 60); do
  if curl -fs http://127.0.0.1:8796/health; then echo; ok=1; break; fi
  sleep 1
done
[ "$ok" = 1 ] || { echo 'The server does not answer' >&2; docker compose -f "$STACK/compose.yaml" logs --tail 30 >&2; exit 1; }

echo '-- nginx'
conf="$CONFDIR/nginx.conf_the_other_wake"
if ! cmp -s nginx.conf_the_other_wake "$conf"; then
  bak="$UP/nginx.bak"
  [ -f "$conf" ] && cp "$conf" "$bak"
  cp nginx.conf_the_other_wake "$conf"
  if nginx -t; then
    systemctl reload nginx
  else
    if [ -f "$bak" ]; then cp "$bak" "$conf"; else rm -f "$conf"; fi
    exit 1
  fi
fi

# The games page lists every folder under public_html that has a manifest
mkdir -p "$WEBROOT/the-other-wake"
cp "$STACK/app/dist/manifest.webmanifest" "$WEBROOT/the-other-wake/"
chown -R "$OWNER:$OWNER" "$WEBROOT/the-other-wake"
