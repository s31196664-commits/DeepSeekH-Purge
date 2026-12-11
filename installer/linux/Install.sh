#!/bin/sh
set -eu
script_dir=$(CDPATH= cd -- "$(dirname -- "$0")" && pwd -P)
node_bin=${DSH_NODE:-node}
if ! command -v "$node_bin" >/dev/null 2>&1; then
    printf '%s\n' 'Node.js 24+ is required. Set DSH_NODE to its executable path.' >&2
    exit 1
fi
exec "$node_bin" "$script_dir/linux-installer.mjs" install "$@"
