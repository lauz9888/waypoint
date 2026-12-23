#!/usr/bin/env bash
# Fails fast, before any setup or model call, when the workflow's `suite`/`case` inputs select no
# eval case, and says what would have matched. `claude plugin eval --case` takes a glob over full
# case names, so `m19` matches nothing while `m19-*` matches m19-requirements-edit-hook; two
# runs dispatched that way (51428266899, 51428310274) got as far as the harness before failing.
#
# Usage: bash scripts/ci/check-eval-case.sh <suite dir under plugins/waypoint/> <case glob>
# A case is a directory under the suite with a prompt.md, named as the harness names it.
set -euo pipefail

suite="${1:?suite}"
glob="${2:?case glob}"
root="plugins/waypoint/$suite"

if [ ! -d "$root" ]; then
  echo "::error::No suite at $root. Suites: $(cd plugins/waypoint && ls -d evals/*/ | sed 's#/$##' | grep -vE '^evals/(fixtures|selected)$' | tr '\n' ' ')"
  exit 1
fi

names=()
for dir in "$root"/*/; do
  [ -f "$dir/prompt.md" ] && names+=("$(basename "$dir")")
done

matched=()
for n in "${names[@]}"; do
  # shellcheck disable=SC2254 # the glob is meant to be a pattern
  case "$n" in $glob) matched+=("$n") ;; esac
done

if [ "${#matched[@]}" -gt 0 ]; then
  echo "case \"$glob\" in $suite: ${#matched[@]} case(s): ${matched[*]}"
  exit 0
fi

# Nothing matched: suggest the glob that would have, from names that start with (or contain) it.
like=()
suggest="$glob*"
for n in "${names[@]}"; do
  case "$n" in "$glob"*) like+=("$n") ;; esac
done
if [ "${#like[@]}" -eq 0 ]; then
  suggest="*$glob*"
  for n in "${names[@]}"; do
    case "$n" in *"$glob"*) like+=("$n") ;; esac
  done
fi

msg="No case in $suite matches \"$glob\": the case input is a glob over full case names."
if [ "${#like[@]}" -gt 0 ]; then
  msg="$msg Did you mean \"$suggest\"? It would match: ${like[*]}"
else
  msg="$msg Cases in $suite: ${names[*]}"
fi
echo "::error::$msg"
exit 1
