# Ghostwriter Skill - Known Blockers

## ✅ Report Creation - FIXED (2026-02-23)

### Previously Blocked
Creating reports via GraphQL mutation failed:
```
Not-NULL violation. null value in column "last_update" of relation "reporting_report" violates not-null constraint
```

### Root Cause (RESOLVED)
**Database missing DEFAULT values on NOT NULL columns:**
- ✅ `reporting_report.last_update` - NOT NULL, no DEFAULT
- ✅ `reporting_report.include_bloodhound_data` - NOT NULL, no DEFAULT  
- ✅ `reporting_report.creation` - NOT NULL, no DEFAULT
- ✅ GraphQL properly doesn't expose `last_update` as input (database should set it)

**Solution Applied:**
```sql
ALTER TABLE reporting_report ALTER COLUMN last_update SET DEFAULT CURRENT_TIMESTAMP;
ALTER TABLE reporting_report ALTER COLUMN include_bloodhound_data SET DEFAULT FALSE;
ALTER TABLE reporting_report ALTER COLUMN creation SET DEFAULT CURRENT_DATE;
```

### Evidence
```
✅ Valid input fields for report_insert_input:
  - docxTemplateId, extraFields, findings, observations, pptxTemplateId
  - project, projectId, title

❌ NOT allowed:
  - last_update (database requires it!)
  - creation (also auto-generated)
```

### Workaround (Current)
1. Create reports via Ghostwriter web UI
2. Then use `getReports()` and `updateReport()` via GraphQL

### Solution Options

**Option A: Fix at Database Level** (Requires Admin Access)
```sql
ALTER TABLE reporting_report 
ALTER COLUMN last_update SET DEFAULT NOW();
```

**Option B: Fix via Ghostwriter Database Trigger** (Requires Admin Access)
```sql
CREATE OR REPLACE FUNCTION update_report_timestamp()
RETURNS TRIGGER AS $$
BEGIN
  IF NEW.last_update IS NULL THEN
    NEW.last_update := NOW();
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER set_report_last_update
BEFORE INSERT OR UPDATE ON reporting_report
FOR EACH ROW
EXECUTE FUNCTION update_report_timestamp();
```

**Option C: Use REST API** (If Ghostwriter provides it)
Check if Ghostwriter has a REST API endpoint for report creation

**Option D: Custom Hasura Action** (For Ghostwriter Team)
Create a custom GraphQL mutation that wraps `insert_report_one` and handles `last_update`

### Status
✅ **FIXED** - Report creation now works!
- 2026-02-23: Applied database DEFAULT values
- 2026-02-23: Verified with test-create-report.js
- All NOT NULL columns now have proper defaults

### Testing (Verification)
```bash
GHOSTWRITER_URL='https://...' \
GHOSTWRITER_USERNAME='user' \
GHOSTWRITER_PASSWORD='pass' \
node examples/test-create-report.js
```

Expected output:
```
✅ TEST PASSED: Report created with last_update field!
```

### Investigation Commands

**1. Check current database schema:**
```sql
\d reporting_report
```

**2. Check if DEFAULT exists:**
```sql
SELECT column_name, is_nullable, column_default 
FROM information_schema.columns 
WHERE table_name='reporting_report' AND column_name='last_update';
```

**3. Check for existing triggers:**
```sql
SELECT trigger_name, trigger_definition
FROM information_schema.triggers
WHERE table_name = 'reporting_report';
```

### Links
- Ghostwriter Issues: https://github.com/GhostWalker/Ghostwriter/issues
- PostgreSQL DEFAULT: https://www.postgresql.org/docs/current/sql-altertable.html
- PostgreSQL Triggers: https://www.postgresql.org/docs/current/sql-createtrigger.html
