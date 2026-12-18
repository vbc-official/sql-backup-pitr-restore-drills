import fs from "node:fs";
import path from "node:path";

export interface SkillInputSpec {
  field: string;
  detail: string;
}

export interface WorkflowStepSpec {
  stepTitle: string;
  actions: string[];
}

export interface SkillSpecification {
  id: string;
  slug: string;
  title: string;
  description: string;
  category: string;
  language: string;
  inputsRequired: SkillInputSpec[];
  workflowSteps: WorkflowStepSpec[];
  rules: string[];
  pitfalls: string[];
  checklist: string[];
}

export interface ValidationSummary {
  slug: string;
  ready: boolean;
  readinessPercent: number;
  presentFields: string[];
  missingFields: string[];
}

export const SKILL_SPEC: SkillSpecification = {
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
};

export function createInputTemplate(): Record<string, string> {
  const template: Record<string, string> = {};
  for (const item of SKILL_SPEC.inputsRequired) {
    template[item.field] = "";
  }
  return template;
}

export function validateSkillInput(payload: Record<string, unknown>): ValidationSummary {
  const presentFields: string[] = [];
  const missingFields: string[] = [];
  for (const item of SKILL_SPEC.inputsRequired) {
    const raw = payload[item.field];
    const hasValue = raw !== undefined && raw !== null && String(raw).trim().length > 0;
    if (hasValue) presentFields.push(item.field);
    else missingFields.push(item.field);
  }
  const total = SKILL_SPEC.inputsRequired.length;
  const readinessPercent = total > 0 ? Math.round((presentFields.length / total) * 1000) / 10 : 100;
  return { slug: SKILL_SPEC.slug, ready: missingFields.length === 0, readinessPercent, presentFields, missingFields };
}

export function buildDetailedAuditReport(payload: Record<string, unknown>): string {
  const summary = validateSkillInput(payload);
  const lines: string[] = [
    `# Audit Report: [${SKILL_SPEC.id}] ${SKILL_SPEC.title}`,
    `- Ready: ${summary.ready}`,
    `- Readiness: ${summary.readinessPercent}%`,
    `- Missing: ${summary.missingFields.join(", ") || "None"}`,
    "",
    "## Workflow Steps",
  ];
  SKILL_SPEC.workflowSteps.forEach((step, idx) => {
    lines.push(`${idx + 1}. **${step.stepTitle}**`);
    step.actions.forEach((a) => lines.push(`   - ${a}`));
  });
  lines.push("", "## Guardrails");
  SKILL_SPEC.rules.forEach((r) => lines.push(`- ${r}`));
  return lines.join("\n");
}

function runCli(): void {
  const args = process.argv.slice(2);
  if (args.includes("--checklist")) {
    console.log(SKILL_SPEC.checklist.map((item, idx) => `${idx + 1}. [ ] ${item}`).join("\n"));
    return;
  }
  const tplIdx = args.indexOf("--template");
  if (tplIdx !== -1 && args[tplIdx + 1]) {
    const outPath = path.resolve(args[tplIdx + 1]);
    fs.writeFileSync(outPath, JSON.stringify(createInputTemplate(), null, 2) + "\n", "utf8");
    console.log("Wrote template:", outPath);
    return;
  }
  const valIdx = args.indexOf("--validate");
  if (valIdx !== -1 && args[valIdx + 1]) {
    const parsed = JSON.parse(fs.readFileSync(path.resolve(args[valIdx + 1]), "utf8")) as Record<string, unknown>;
    const result = validateSkillInput(parsed);
    console.log(JSON.stringify(result, null, 2));
    if (!result.ready) process.exitCode = 2;
    return;
  }
  console.log(JSON.stringify({
    id: SKILL_SPEC.id,
    slug: SKILL_SPEC.slug,
    title: SKILL_SPEC.title,
    category: SKILL_SPEC.category,
    inputs: SKILL_SPEC.inputsRequired.map((x) => x.field),
  }, null, 2));
}

if (process.argv[1] && process.argv[1].endsWith("skill_runner.ts")) {
  runCli();
}
