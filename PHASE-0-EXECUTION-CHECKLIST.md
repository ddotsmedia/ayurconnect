# PHASE 0 EXECUTION CHECKLIST
**Advanced Hospital Listing Implementation**  
**Date Started:** [your date]  
**Status:** In Progress  

---

## PRE-FLIGHT CHECKLIST — 6 Steps (30 minutes)

### STEP 1: Verify Local Environment

**Location:** Your local development machine or cloud container (NOT VPS yet)

```bash
# 1.1 Check Git status
cd /path/to/ayurconnect  # Navigate to your local clone
git status
# Expected: On branch main, nothing to commit, working tree clean
# If you see changes: STOP and commit/stash them first

# 1.2 Check git log (verify you have recent commits)
git log --oneline -5
# Expected: See recent commits from main branch

# 1.3 Verify remote
git remote -v
# Expected: origin  https://github.com/ayurconnect/ayurconnect.git (fetch)
#          origin  https://github.com/ayurconnect/ayurconnect.git (push)

# 1.4 Check Node/pnpm versions
node --version
# Expected: v18.x or v20.x (Node 18+)

pnpm --version
# Expected: 8.x or 9.x (pnpm 8+)

# 1.5 Verify no .env files in repo
find . -name ".env*" -type f
# Expected: ONLY .env.example or .env.template (no .env.local, .env.production)

# 1.6 Check git ignore
git check-ignore -v .env.local
# Expected: .env.local is gitignored (output shows .gitignore rule)

✅ SIGN OFF: All local checks pass __________ (init & date)
```

---

### STEP 2: Database Backup (VPS)

**Location:** SSH to VPS (YOUR_VPS_IP)

```bash
# 2.1 SSH to VPS
ssh user@YOUR_VPS_IP
# Expected: You're now on the VPS

# 2.2 Navigate to ayurconnect directory
cd /home/claude/ayurconnect
pwd
# Expected: /home/claude/ayurconnect

# 2.3 Create backup directory with timestamp
BACKUP_DATE=$(date +%Y%m%d-%H%M%S)
mkdir -p backups/$BACKUP_DATE
echo "Backup directory: backups/$BACKUP_DATE"

# 2.4 Backup PostgreSQL database (CRITICAL)
# DATABASE_URL comes from apps/api/.env. Never write the password into this file.
export DATABASE_URL=$(grep -E '^DATABASE_URL=' apps/api/.env | head -1 | cut -d= -f2- | tr -d '"')
pg_dump "$DATABASE_URL" \
  > backups/$BACKUP_DATE/ayurconnect-db-backup-$BACKUP_DATE.sql

# 2.5 Verify backup created and has content
ls -lh backups/$BACKUP_DATE/ayurconnect-db-backup-*.sql
file backups/$BACKUP_DATE/ayurconnect-db-backup-*.sql
# Expected: File exists, size > 1MB, type: ASCII text

# 2.6 Backup environment files (DO NOT COMMIT THESE)
cp apps/web/.env.production backups/$BACKUP_DATE/web-env-production.backup
cp apps/api/.env.production backups/$BACKUP_DATE/api-env-production.backup
ls -lh backups/$BACKUP_DATE/*.backup

# 2.7 Backup current builds (in case we need to quick-revert)
cp -r apps/web/.next backups/$BACKUP_DATE/web-next-$(date +%s).backup
cp -r apps/api/dist backups/$BACKUP_DATE/api-dist-$(date +%s).backup
echo "Build backups created"

# 2.8 Create backup info file
cat > backups/$BACKUP_DATE/BACKUP_INFO.txt << 'EOF'
Backup Date: $(date)
Database: ayurconnect (PostgreSQL on port 5435)
Current Git Commit: $(git rev-parse HEAD)
Feature Branch Target: feat/advanced-hospital-listing
Hospitals in DB: $(psql postgresql://localhost:5435/ayurconnect -t -c "SELECT COUNT(*) FROM \"Hospital\";")
Doctors in DB: $(psql postgresql://localhost:5435/ayurconnect -t -c "SELECT COUNT(*) FROM \"Doctor\";")
EOF

# 2.9 Verify backup integrity
du -sh backups/$BACKUP_DATE/
echo "Total backup size: $(du -sh backups/$BACKUP_DATE/ | cut -f1)"

# 2.10 Cleanup old backups (keep only last 5)
cd backups
ls -dt */ | tail -n +6 | xargs rm -rf
echo "Old backups cleaned up"

✅ SIGN OFF: Database backup complete and verified __________ (init & date)
```

---

### STEP 3: VPS State Verification

**Location:** Still SSH'd to VPS

```bash
# 3.1 Check disk space (need >50GB free)
df -h
# Expected: Avail column shows 50GB+ free
# If < 50GB: STOP and cleanup before proceeding

# 3.2 Check running services
pm2 status
# Expected: 
#   id  name              status      
#   15  ayurconnect-api   online      
#   16  ayurconnect-web   online      
# Other IDs (0-14) should be online (other projects)

# 3.3 Verify ports are available
netstat -tuln | grep -E '3100|4100|5435'
# Expected:
#   tcp    0    0 127.0.0.1:3100        LISTEN  (Next.js web)
#   tcp    0    0 127.0.0.1:4100        LISTEN  (Fastify API)
#   tcp    0    0 127.0.0.1:5435        LISTEN  (PostgreSQL)

# 3.4 Test database connection (CRITICAL)
psql "$DATABASE_URL" -c "SELECT version();"
# Expected: PostgreSQL version info printed (e.g., PostgreSQL 14.x)

# 3.5 Verify database not corrupted
psql postgresql://localhost:5435/ayurconnect -c "SELECT COUNT(*) as hospital_count FROM \"Hospital\";"
# Expected: 16 (current hospital count)

psql postgresql://localhost:5435/ayurconnect -c "SELECT COUNT(*) as doctor_count FROM \"Doctor\";"
# Expected: 48 (current doctor count)

# 3.6 Check available memory
free -h
# Expected: Plenty of memory available (not critical if using swap, but note it)

# 3.7 Verify git repository state
cd /home/claude/ayurconnect
git status
# Expected: On branch main, nothing to commit

git log --oneline -1
# Expected: Latest commit hash shown

✅ SIGN OFF: VPS state verified and healthy __________ (init & date)
```

---

### STEP 4: Live Website Baseline

**Location:** Browser or local terminal

```bash
# 4.1 Test web frontend is responding
curl -I https://ayurconnect.com/
# Expected: HTTP/2 200 OK

# 4.2 Test API is responding
curl -s http://127.0.0.1:4100/api/hospitals?limit=1 | jq '.length'
# Expected: 16 (current hospital count)

# 4.3 Test doctor endpoint
curl -s http://127.0.0.1:4100/api/doctors?limit=1 | jq '.length'
# Expected: 48 (current doctor count)

# 4.4 Verify no errors in API response
curl -s http://127.0.0.1:4100/api/hospitals | jq '.[] | select(.id) | {id, name}' | head -5
# Expected: Valid JSON with hospital IDs and names

# 4.5 Take screenshot of current website (manual)
# Open: https://ayurconnect.com/ in browser
# Take full-page screenshot
# Save as: screenshot-baseline-$(date +%Y%m%d).png
# Purpose: Visual reference of current state before changes

# 4.6 Document current state
cat > CURRENT-STATE-$(date +%Y%m%d).md << 'EOF'
# AyurConnect Current State Baseline

**Date:** $(date)
**Git Commit:** $(git rev-parse HEAD)
**Feature Branch Target:** feat/advanced-hospital-listing

## Database Status
- Hospitals: 16 verified facilities
- Doctors: 48 verified practitioners
- Database Size: $(psql postgresql://localhost:5435/ayurconnect -t -c "SELECT pg_size_pretty(pg_database_size('ayurconnect'));")

## Services Running
- Web (port 3100): ✓ Online
- API (port 4100): ✓ Online
- Database (port 5435): ✓ Online

## Website Health
- Frontend: https://ayurconnect.com/ ✓ 200 OK
- API: http://127.0.0.1:4100/api/hospitals ✓ Responding
- Last Verified: $(date)

## Notes
- No active feature branches
- Main branch clean
- All backups current
EOF

✅ SIGN OFF: Website baseline documented __________ (init & date)
```

---

### STEP 5: Git Safety Tag

**Location:** Local machine or VPS terminal

```bash
# 5.1 Create git tag for this exact state
git tag -a "pre-phase1-$(date +%Y%m%d-%H%M%S)" \
  -m "Production state before advanced hospital listing Phase 1 development"

# 5.2 Verify tag created
git tag -l | grep "pre-phase1"
# Expected: pre-phase1-YYYYMMDD-HHMMSS shown

# 5.3 Push tag to remote
git push origin pre-phase1-$(date +%Y%m%d-%H%M%S)
# Expected: Tag pushed to remote successfully
# This allows revert to this exact state if needed

# 5.4 Verify tag on remote
git ls-remote --tags origin | grep "pre-phase1"
# Expected: Tag shown in remote

✅ SIGN OFF: Git safety tag created and pushed __________ (init & date)
```

---

### STEP 6: Session Rules Acknowledgment

**Read carefully, then sign:**

```
SESSION RULES ACKNOWLEDGED:

✓ Database Operations
  ❌ Will NOT run: pnpm db:seed
  ❌ Will NOT run: pnpm exec prisma db:push --force-unsafe
  ✅ Will ONLY use: pnpm exec prisma migrate dev --name [feature]
  
✓ VPS Operations
  ❌ Will NOT touch other projects (0-14)
  ❌ Will NOT edit files outside /home/claude/ayurconnect/
  ✅ Will work ONLY on ayurconnect (IDs 15-16)
  
✓ Build & Deployment
  ❌ Will NOT deploy without local testing
  ❌ Will NOT skip TypeScript verification
  ✅ Will always: tsc --noEmit, build locally, test, commit, push, then deploy
  ✅ Will always: rm -rf apps/web/.next apps/api/dist before building on VPS
  
✓ TypeScript & Type Safety
  ❌ Will NOT use: any type, @ts-ignore, ignore strict mode
  ✅ Will ALWAYS: pnpm exec tsc --noEmit before commits
  ✅ Will ALWAYS: Fix TypeScript errors, not suppress them
  
✓ Mobile-First Design
  ❌ Will NOT design desktop-first then shrink
  ✅ Will ALWAYS: Test 375px (mobile), 768px (tablet), 1024px (desktop)
  ✅ Will ALWAYS: Ensure touch targets >= 48px
  
✓ Environment & Secrets
  ❌ Will NOT commit .env files
  ❌ Will NOT hardcode API endpoints
  ✅ Will ALWAYS: Use environment variables (NEXT_PUBLIC_APP_URL)
  ✅ Will ALWAYS: Keep secrets out of code
  
✓ Git Workflow
  ❌ Will NOT force push
  ❌ Will NOT skip pre-commit checks
  ✅ Will ALWAYS: Proper commit messages with Co-Authored-By
  ✅ Will ALWAYS: Review git diff before pushing

✓ Safety Protocol
  ✅ Will ALWAYS: Backup before changes
  ✅ Will ALWAYS: Test on staging before production
  ✅ Will ALWAYS: Follow deployment procedure exactly
  ✅ Will ALWAYS: Monitor 24 hours after deployment
  ✅ Will ALWAYS: Know how to rollback

✓ Transparency & Communication
  ✅ Will report blockers immediately
  ✅ Will show code for review before committing
  ✅ Will not silently fix or work around issues

═══════════════════════════════════════════════════════════

I have read and understand all session rules.
I will follow the safety protocol exactly as written.
I understand the consequences of violations (data loss, VPS damage).
I am ready to begin Phase 1 development.

Signature: ________________________
Date: ________________________
Witness: ________________________
```

---

## PHASE 0 COMPLETION SUMMARY

**Checkpoints Verified:**
- ✅ Local environment ready (Node, pnpm, git)
- ✅ Production database backed up and verified
- ✅ VPS state healthy (disk, services, ports, database)
- ✅ Website baseline documented (screenshots, API tests)
- ✅ Git safety tag created and pushed
- ✅ Session rules acknowledged and signed

**Backup Locations:**
- Production DB: `/home/claude/ayurconnect/backups/[BACKUP_DATE]/ayurconnect-db-backup-*.sql`
- .env backups: `/home/claude/ayurconnect/backups/[BACKUP_DATE]/*.backup`
- Build backups: `/home/claude/ayurconnect/backups/[BACKUP_DATE]/*.backup`
- Git tag: `pre-phase1-[YYYYMMDD-HHMMSS]` (remote: origin)

**Ready for Phase 1?** ✅ YES / ⏸️ PAUSE (if issues found)

---

## IF ANYTHING FAILS

**Issue:** Database backup fails  
**Action:** Check PostgreSQL is running (`psql --version`). Verify connection string. Check disk space.

**Issue:** VPS ports not responding  
**Action:** SSH and restart services: `pm2 restart 15 16`

**Issue:** Git tag push fails  
**Action:** Verify you have push permissions. Check remote: `git remote -v`

**Issue:** Can't access VPS  
**Action:** Verify SSH key, verify VPS IP YOUR_VPS_IP is correct, check network connectivity

**Issue:** Any other blocker**  
**Action:** STOP. Do not proceed to Phase 1. Document the issue and ask for help.

---

## SIGN-OFF

**Phase 0 Completion Date/Time:** _______________
**Verified By:** _______________
**All backups secure:** ✅ YES / ❌ NO
**All checks passing:** ✅ YES / ❌ NO
**Ready for Phase 1:** ✅ YES / ⏸️ NOT YET

---

**NEXT:** Once Phase 0 is complete, begin Phase 1 (Database & API)
- Create feature branch: `git checkout -b feat/advanced-hospital-listing`
- Extend Prisma schema
- Create API endpoints
- Test locally
- Commit and push
