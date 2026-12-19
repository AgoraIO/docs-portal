#!/bin/sh
set -eu

# Set once at the first production rollout and keep it on subsequent releases.
# Never substitute the current build/container time when the value is absent.
launch_at=${IM_WEB_DEMO_LAUNCHED_AT:-}
launch_json=null
if [ -n "$launch_at" ]; then
  case "$launch_at" in
    *[!0-9T:Z.+-]*)
      echo 'IM_WEB_DEMO_LAUNCHED_AT must contain only timestamp characters' >&2
      exit 1
      ;;
  esac
  if ! printf '%s\n' "$launch_at" | grep -Eq '^[0-9]{4}-[0-9]{2}-[0-9]{2}T[0-9]{2}:[0-9]{2}:[0-9]{2}(\.[0-9]{1,3})?(Z|[+-][0-9]{2}:[0-9]{2})$'; then
    echo 'IM_WEB_DEMO_LAUNCHED_AT must be an ISO timestamp with a timezone' >&2
    exit 1
  fi
  launch_json="\"$launch_at\""
fi
printf '{"im-web-demo":%s}\n' "$launch_json" > "${DOCS_WEB_ROOT:-/usr/share/nginx/html}/__demo-launches.json"
