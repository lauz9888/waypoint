#!/usr/bin/env bash
# Makes Claude Code's Linux sandbox usable on a GitHub Ubuntu runner, and proves it, before any
# behavioural eval runs. Used by .github/workflows/behavioural-evals.yml; needs sudo.
#
# The sandbox runs each agent Bash command inside bubblewrap (bwrap), then creates a user namespace
# *inside* that one and writes /proc/self/setgroups. On Ubuntu that fails with
#   apply-seccomp: write /proc/self/setgroups (nested userns is capability-restricted; ...)
# and every agent Bash call errors, while the eval job can still go green (runs 47647176011 and
# 47648322345). Relaxing kernel.apparmor_restrict_unprivileged_userns alone wasn't enough
# (run 47648322345): a plain nested namespace then worked, but the sandbox's didn't.
#
# Steps: print diagnostics; relax the AppArmor restrictions that can apply; then check the exact
# pattern the sandbox uses (a user namespace created inside bwrap's, mapping IDs) and exit 1 if it
# still fails, so a broken sandbox stops the job before the evals use any model calls.

set -uo pipefail

# Overridable only so the script can be exercised off a real runner.
PROC_SYS="${PROC_SYS:-/proc/sys}"
APPARMOR_DIR="${APPARMOR_DIR:-/etc/apparmor.d}"

section() { printf '\n== %s\n' "$1"; }

diagnose() {
  section "environment"
  uname -r
  (lsb_release -ds 2>/dev/null || head -2 /etc/os-release)
  bwrap --version 2>&1 || echo "bwrap: not installed"
  for k in apparmor_restrict_unprivileged_userns apparmor_restrict_unprivileged_unconfined unprivileged_userns_clone; do
    f="$PROC_SYS/kernel/$k"
    [ -e "$f" ] && echo "kernel.$k = $(cat "$f")"
  done
  [ -e "$PROC_SYS/user/max_user_namespaces" ] && echo "user.max_user_namespaces = $(cat "$PROC_SYS/user/max_user_namespaces")"
  section "AppArmor profiles mentioning bwrap or user namespaces"
  ls -1 "$APPARMOR_DIR" 2>/dev/null | grep -i -E 'bwrap|userns|unpriv' || echo "(no matching profile files)"
  sudo aa-status 2>/dev/null | grep -i -E 'bwrap|userns|unpriv' || echo "(no matching loaded profiles)"
}

# The sandbox's pattern: bwrap creates a user namespace; something inside creates another and maps
# IDs in it (unshare --map-root-user writes "deny" to /proc/self/setgroups, then uid/gid maps).
check_nested_in_bwrap() {
  bwrap --ro-bind / / --dev /dev --proc /proc --unshare-user --unshare-pid -- \
    unshare --user --map-root-user true
}

diagnose

section "check before changes"
if check_nested_in_bwrap; then
  echo "nested user namespace inside bwrap: OK already"
  exit 0
fi
echo "nested user namespace inside bwrap: blocked; relaxing AppArmor"

section "relaxing AppArmor"
for k in apparmor_restrict_unprivileged_userns apparmor_restrict_unprivileged_unconfined; do
  if [ -e "$PROC_SYS/kernel/$k" ]; then
    sudo sysctl -w "kernel.$k=0"
  fi
done
# Profiles that confine bwrap or unprivileged user namespaces (e.g. Ubuntu's bwrap-userns-restrict,
# which drops capabilities from whatever runs inside bwrap). Unload, don't delete: the runner is
# discarded after the job.
for p in "$APPARMOR_DIR"/*bwrap* "$APPARMOR_DIR"/unprivileged_userns; do
  [ -e "$p" ] || continue
  echo "unloading $p"
  sudo apparmor_parser -R "$p" || echo "  (not loaded, or couldn't unload)"
done

section "check after changes"
if check_nested_in_bwrap; then
  echo "nested user namespace inside bwrap: OK"
  exit 0
fi
diagnose
echo "::error::A user namespace still can't be created inside bwrap, so every agent Bash call would fail in the eval sandbox. See the diagnostics above."
exit 1
