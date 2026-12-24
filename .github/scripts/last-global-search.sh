#!/usr/bin/env bash
set -euo pipefail

# A replay can fail after the index swap. Only the publication step determines
# which revision is live. Empty output means no publication in Actions history.
api="repos/$GITHUB_REPOSITORY/actions"
for ((page=1; ; page++)); do
  runs=$(gh api "$api/workflows/global-search.yml/runs?branch=release%2Fprod&event=workflow_dispatch&status=completed&per_page=25&page=$page" \
    --jq '.workflow_runs[] | [.id,.head_sha] | @tsv')
  [[ -n "$runs" ]] || break
  while read -r id sha; do
    swapped=$(gh api "$api/runs/$id/jobs?filter=latest" \
      --jq 'any(.jobs[].steps[]?; .name == "Sync Algolia search index" and .conclusion == "success")')
    if [[ "$swapped" == true ]]; then
      echo "$sha"
      exit 0
    fi
  done <<< "$runs"
done
