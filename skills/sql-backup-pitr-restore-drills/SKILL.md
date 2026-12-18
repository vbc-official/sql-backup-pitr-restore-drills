---
name: sql-backup-pitr-restore-drills
description: >-
  Use when: Setting up production disaster recovery (RPO/RTO targets) for PostgreSQL, MySQL, or managed cloud databases. Designs automated physical and logical database backup pipelines with continuous WAL archiving for Point-in-Time Recovery (PITR) and scheduled restore drills. Produces: Backup & PITR architecture configuration (pgBackRest/WAL-G/managed). | Kích hoạt khi cần: Sao lưu Tự động, Phục hồi Điểm Thời gian (PITR) và Diễn tập Khôi phục - Thiết kế luồng sao lưu cơ sở dữ liệu vật lý và logic tự động với lưu trữ WAL liên tục cho Point-in-Time Recovery (PITR) và diễn tập khôi phục định kỳ..
---

# Automated Backups, Point-in-Time Recovery (PITR), and Restore Drills (Sao lưu Tự động, Phục hồi Điểm Thời gian (PITR) và Diễn tập Khôi phục)

> **Language Rule / Quy tắc ngôn ngữ:** Respond in the user's language (English or Vietnamese) or bilingually when requested.
> **Category / Danh mục:** Database & SQL Engineering | **Repository:** `vbc-official/sql-backup-pitr-restore-drills`
> **VI Summary:** Thiết kế luồng sao lưu cơ sở dữ liệu vật lý và logic tự động với lưu trữ WAL liên tục cho Point-in-Time Recovery (PITR) và diễn tập khôi phục định kỳ.

## 1. When to Use / Khi nào kích hoạt
- Setting up production disaster recovery (RPO/RTO targets) for PostgreSQL, MySQL, or managed cloud databases.
- Protecting against accidental DROP TABLE, bad migrations, or ransomware via immutable off-site backups.
- Establishing automated or scheduled restore verification drills.

## 2. Core Principles & Standards / Nguyên tắc & Tiêu chuẩn
- An untested backup is not a backup; only a verified restore into an isolated environment proves recoverability.
- Physical base backups + continuous WAL/binlog archiving enable Point-in-Time Recovery (PITR) to any second before a bad deployment.
- Store backups in a separate account/bucket with Object Lock (immutability) and encryption so compromised app credentials cannot delete backups.

## 3. Required Inputs / Dữ liệu đầu vào
| Input Field | Requirement & Format |
| :--- | :--- |
| **RPO & RTO Targets** | Maximum acceptable data loss (e.g., RPO <= 5 min) and recovery time (e.g., RTO <= 30 min). |
| **Database Size & WAL Rate** | Total DB size in GB/TB and daily WAL/binlog volume. |
| **Engine & Tooling** | PostgreSQL (pgBackRest, WAL-G, Barman, RDS/Cloud SQL) or MySQL (xtrabackup). |
| **Compliance & Retention** | Required retention periods (e.g., 7d PITR, 30d daily, 12m monthly). |

## 4. Step-by-Step Workflow / Quy trình thực hiện
### Step 1: Configure Physical Base Backups and WAL Archiving
  - Enable archive_mode = on and configure archive_command (e.g., pgBackRest or wal-g wal-push) to ship WAL segments to object storage.
  - Schedule full backups weekly and differential/incremental backups daily.

### Step 2: Harden Backup Storage and Encryption
  - Isolate backup buckets in a separate cloud account/IAM role with write-once/Object Lock retention and KMS encryption.
  - Store encryption keys and backup manifests outside the primary database host.

### Step 3: Add Logical Exports for Granular Recovery
  - Supplement physical PITR with scheduled pg_dump -Fc (custom format) for fast single-table or schema-level restores if needed.
  - Verify pg_dump runs against a read replica when possible to avoid I/O impact on the primary.

### Step 4: Execute Automated Restore Drills
  - Periodically restore the latest base backup + WAL to an isolated staging instance with a target recovery_target_time.
  - Measure actual restore duration against RTO, run row-count/checksum queries, and verify application boot.

### Step 5: Monitor Archive Lag and Backup Freshness
  - Monitor pg_stat_archiver (failed_count, last_failed_time) and alert if WAL archiving stalls.
  - Alert if the last successful base backup age exceeds 26 hours (for daily schedules).

## 5. Rules, Formulas & Guardrails / Quy tắc kiểm soát
- 3-2-1-1 Backup Rule: 3 copies, 2 media types, 1 off-site, 1 immutable/air-gapped.
- PITR Verification: Check archive_command exit codes; a silent failure fills pg_wal until the primary database crashes.
- Restore Safety: Always set recovery_target_action = 'pause' or 'promote' in an isolated network so restored instances never connect to production queues/webhooks.

## 6. Common Pitfalls & Verification Checklist / Lỗi thường gặp & Checklist nghiệm thu
### Common Pitfalls to Avoid
- [!] Relying solely on pg_dump once a day (24-hour RPO) and discovering restore takes 8 hours on a large database.
- [!] Allowing the database server's IAM role to delete backup objects in S3, leaving backups vulnerable to credential compromise.
- [!] Never testing a restore until an actual outage, only to discover corrupted WAL segments or missing decryption keys.

### Verification Checklist
- [ ] Backup & PITR architecture configuration (pgBackRest/WAL-G/managed).
- [ ] Step-by-step PITR recovery runbook with recovery_target_time commands.
- [ ] Isolated restore drill log recording measured RTO, RPO, and integrity checks.
- [ ] Alerting rules for pg_stat_archiver failures and stale backups.
