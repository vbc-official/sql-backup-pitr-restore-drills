#!/usr/bin/env bash
set -euo pipefail

SKILL_ID="067"
SKILL_SLUG="sql-backup-pitr-restore-drills"
REPO_URL="https://github.com/vbc-official/sql-backup-pitr-restore-drills.git"
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"

show_help() {
  cat <<EOF
Usage: bash scripts/quickstart.sh [--info | --inputs | --checklist | --template FILE | --validate FILE | --install DIR]
Skill: [${SKILL_ID}] ${SKILL_SLUG}
EOF
}

show_info() {
  printf 'Skill ID: %s\n' "${SKILL_ID}"
  printf 'Slug:     %s\n' "${SKILL_SLUG}"
  printf 'Repo:     %s\n' "${REPO_URL}"
}

show_inputs() {
  printf 'Required inputs for %s:\n' "${SKILL_SLUG}"
  printf '  - %s: %s\n' "RPO & RTO Targets" "Maximum acceptable data loss (e.g., RPO <= 5 min) and recovery time (e.g., RTO <= 30 min)."
  printf '  - %s: %s\n' "Database Size & WAL Rate" "Total DB size in GB/TB and daily WAL/binlog volume."
  printf '  - %s: %s\n' "Engine & Tooling" "PostgreSQL (pgBackRest, WAL-G, Barman, RDS/Cloud SQL) or MySQL (xtrabackup)."
  printf '  - %s: %s\n' "Compliance & Retention" "Required retention periods (e.g., 7d PITR, 30d daily, 12m monthly)."
}

show_checklist() {
  printf 'Verification checklist for %s:\n' "${SKILL_SLUG}"
  printf '%s\n' "1. [ ] Backup & PITR architecture configuration (pgBackRest/WAL-G/managed)."
  printf '%s\n' "2. [ ] Step-by-step PITR recovery runbook with recovery_target_time commands."
  printf '%s\n' "3. [ ] Isolated restore drill log recording measured RTO, RPO, and integrity checks."
  printf '%s\n' "4. [ ] Alerting rules for pg_stat_archiver failures and stale backups."
}

MODE="${1:---info}"
case "${MODE}" in
  --help|-h) show_help ;;
  --info) show_info ;;
  --inputs) show_inputs ;;
  --checklist) show_checklist ;;
  --template)
    OUT_FILE="${2:-input-template.json}"
    if command -v python >/dev/null 2>&1; then python "${SCRIPT_DIR}/run_skill.py" --template "${OUT_FILE}"; else node "${SCRIPT_DIR}/validate_skill.js" --template "${OUT_FILE}"; fi
    ;;
  --validate)
    IN_FILE="${2:?Missing input JSON file path}"
    if command -v python >/dev/null 2>&1; then python "${SCRIPT_DIR}/run_skill.py" --validate "${IN_FILE}"; else node "${SCRIPT_DIR}/validate_skill.js" --validate "${IN_FILE}"; fi
    ;;
  --install)
    TARGET_DIR="${2:-.agents/skills/${SKILL_SLUG}}"
    git clone "${REPO_URL}" "${TARGET_DIR}"
    ;;
  *)
    show_help
    exit 1
    ;;
esac
