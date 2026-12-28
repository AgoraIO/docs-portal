#!/usr/bin/env bash
set -euo pipefail

# A replay can fail after the index swap. Only the publication step determines
# which revision is live. Empty output means no publication in Actions history.
api="repos/$GITHUB_REPOSITORY/actions"
for ((page=1; ; page++)); do
  # A run being retried may already have published on a previous attempt.
  runs=$(gh api "$api/workflows/global-search.yml/runs?branch=release%2Fprod&event=workflow_dispatch&per_page=25&page=$page" \
    --jq '.workflow_runs[] | [.id,.head_sha] | @tsv')
  [[ -n "$runs" ]] || break
  while read -r id sha; do
    swapped=$(gh api "$api/runs/$id/jobs?filter=all&per_page=100" --paginate \
      --jq 'any(.jobs[].steps[]?; .name == "Sync Algolia search index" and .conclusion == "success")')
    # gh prints one boolean per page.
    if grep -qx true <<< "$swapped"; then
      echo "$sha"
      exit 0
    fi
  done <<< "$runs"
done
