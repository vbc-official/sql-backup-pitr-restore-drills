#!/usr/bin/env python3
"""Python runner and input validator for sql-backup-pitr-restore-drills."""

import argparse
import json
import sys
from pathlib import Path
from typing import Any, Dict, List

SKILL_SPEC: Dict[str, Any] = json.loads(r"""{
  "id": "067",
  "slug": "sql-backup-pitr-restore-drills",
  "title": "Automated Backups, Point-in-Time Recovery (PITR), and Restore Drills",
  "description": "Designs automated physical and logical database backup pipelines with continuous WAL archiving for Point-in-Time Recovery (PITR) and scheduled restore drills.",
  "category": "Database & SQL Engineering",
  "language": "en",
  "nd30Compliant": false,
  "inputsRequired": [
    {
      "field": "RPO & RTO Targets",
      "detail": "Maximum acceptable data loss (e.g., RPO <= 5 min) and recovery time (e.g., RTO <= 30 min)."
    },
    {
      "field": "Database Size & WAL Rate",
      "detail": "Total DB size in GB/TB and daily WAL/binlog volume."
    },
    {
      "field": "Engine & Tooling",
      "detail": "PostgreSQL (pgBackRest, WAL-G, Barman, RDS/Cloud SQL) or MySQL (xtrabackup)."
    },
    {
      "field": "Compliance & Retention",
      "detail": "Required retention periods (e.g., 7d PITR, 30d daily, 12m monthly)."
    }
  ],
  "workflowSteps": [
    {
      "stepTitle": "Configure Physical Base Backups and WAL Archiving",
      "actions": [
        "Enable archive_mode = on and configure archive_command (e.g., pgBackRest or wal-g wal-push) to ship WAL segments to object storage.",
        "Schedule full backups weekly and differential/incremental backups daily."
      ]
    },
    {
      "stepTitle": "Harden Backup Storage and Encryption",
      "actions": [
        "Isolate backup buckets in a separate cloud account/IAM role with write-once/Object Lock retention and KMS encryption.",
        "Store encryption keys and backup manifests outside the primary database host."
      ]
    },
    {
      "stepTitle": "Add Logical Exports for Granular Recovery",
      "actions": [
        "Supplement physical PITR with scheduled pg_dump -Fc (custom format) for fast single-table or schema-level restores if needed.",
        "Verify pg_dump runs against a read replica when possible to avoid I/O impact on the primary."
      ]
    },
    {
      "stepTitle": "Execute Automated Restore Drills",
      "actions": [
        "Periodically restore the latest base backup + WAL to an isolated staging instance with a target recovery_target_time.",
        "Measure actual restore duration against RTO, run row-count/checksum queries, and verify application boot."
      ]
    },
    {
      "stepTitle": "Monitor Archive Lag and Backup Freshness",
      "actions": [
        "Monitor pg_stat_archiver (failed_count, last_failed_time) and alert if WAL archiving stalls.",
        "Alert if the last successful base backup age exceeds 26 hours (for daily schedules)."
      ]
    }
  ],
  "rules": [
    "3-2-1-1 Backup Rule: 3 copies, 2 media types, 1 off-site, 1 immutable/air-gapped.",
    "PITR Verification: Check archive_command exit codes; a silent failure fills pg_wal until the primary database crashes.",
    "Restore Safety: Always set recovery_target_action = 'pause' or 'promote' in an isolated network so restored instances never connect to production queues/webhooks."
  ],
  "pitfalls": [
    "Relying solely on pg_dump once a day (24-hour RPO) and discovering restore takes 8 hours on a large database.",
    "Allowing the database server's IAM role to delete backup objects in S3, leaving backups vulnerable to credential compromise.",
    "Never testing a restore until an actual outage, only to discover corrupted WAL segments or missing decryption keys."
  ],
  "checklist": [
    "Backup & PITR architecture configuration (pgBackRest/WAL-G/managed).",
    "Step-by-step PITR recovery runbook with recovery_target_time commands.",
    "Isolated restore drill log recording measured RTO, RPO, and integrity checks.",
    "Alerting rules for pg_stat_archiver failures and stale backups."
  ]
}""")


def build_template() -> Dict[str, str]:
    """Create starter JSON keyed by every required field."""
    return {item["field"]: "" for item in SKILL_SPEC["inputsRequired"]}


def validate_payload(payload: Dict[str, Any]) -> Dict[str, Any]:
    """Validate input JSON against required fields."""
    missing: List[str] = []
    present: List[str] = []
    for item in SKILL_SPEC["inputsRequired"]:
        field = item["field"]
        val = payload.get(field)
        if val is None or (isinstance(val, str) and not val.strip()):
            missing.append(field)
        else:
            present.append(field)
    total = len(SKILL_SPEC["inputsRequired"])
    score = round((len(present) / total) * 100, 1) if total else 100.0
    return {
        "skill": SKILL_SPEC["slug"],
        "ready": len(missing) == 0,
        "readinessPercent": score,
        "presentFields": present,
        "missingFields": missing,
    }


def render_runbook(payload: Dict[str, Any]) -> str:
    """Render structured Markdown runbook from supplied inputs."""
    lines = [
        f"# Runbook: [{SKILL_SPEC['id']}] {SKILL_SPEC['title']}",
        f"- Category: {SKILL_SPEC['category']}",
        "",
        "## Provided Inputs",
    ]
    for item in SKILL_SPEC["inputsRequired"]:
        field = item["field"]
        lines.append(f"- **{field}**: {payload.get(field, '<missing>')}")
    lines.append("")
    lines.append("## Workflow Steps")
    for idx, step in enumerate(SKILL_SPEC["workflowSteps"], start=1):
        lines.append(f"{idx}. **{step['stepTitle']}**")
        for act in step["actions"]:
            lines.append(f"   - {act}")
    lines.append("")
    lines.append("## Checklist")
    for chk in SKILL_SPEC["checklist"]:
        lines.append(f"- [ ] {chk}")
    return "\n".join(lines)


def main() -> int:
    parser = argparse.ArgumentParser(description=f"Runner for {SKILL_SPEC['slug']}")
    parser.add_argument("--info", action="store_true")
    parser.add_argument("--checklist", action="store_true")
    parser.add_argument("--template", metavar="FILE")
    parser.add_argument("--validate", metavar="FILE")
    parser.add_argument("--runbook", metavar="FILE")
    args = parser.parse_args()

    if args.template:
        out_path = Path(args.template)
        out_path.write_text(json.dumps(build_template(), indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
        print(f"Wrote starter input template to {out_path}")
        return 0
    if args.validate:
        data = json.loads(Path(args.validate).read_text(encoding="utf-8"))
        report = validate_payload(data)
        print(json.dumps(report, indent=2, ensure_ascii=False))
        return 0 if report["ready"] else 2
    if args.runbook:
        data = json.loads(Path(args.runbook).read_text(encoding="utf-8"))
        print(render_runbook(data))
        return 0
    if args.checklist:
        for idx, chk in enumerate(SKILL_SPEC["checklist"], start=1):
            print(f"{idx}. [ ] {chk}")
        return 0

    print(json.dumps({
        "id": SKILL_SPEC["id"],
        "slug": SKILL_SPEC["slug"],
        "title": SKILL_SPEC["title"],
        "category": SKILL_SPEC["category"],
        "requiredInputCount": len(SKILL_SPEC["inputsRequired"]),
        "workflowStepCount": len(SKILL_SPEC["workflowSteps"]),
    }, indent=2, ensure_ascii=False))
    return 0


if __name__ == "__main__":
    sys.exit(main())
