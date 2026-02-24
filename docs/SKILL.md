---
name: ghostwriter-client
description: Ghostwriter GraphQL API client for penetration test reporting. Use for authenticating with Ghostwriter instances, creating/querying findings and reports, managing clients and projects, schema introspection, and integrating with pentesting agents for automated report generation. Supports self-signed certificates. Auto-formats all rich text fields for DOCX export compatibility.
---

# Ghostwriter Client

Node.js client for the [Ghostwriter](https://www.ghostwriter.wiki/) GraphQL API (Hasura-based).

## Quick Start

```javascript
const GhostwriterClient = require('./lib/ghostwriter-client');

const gw = new GhostwriterClient({
  url: process.env.GHOSTWRITER_URL,       // https://host/v1/graphql
  username: process.env.GHOSTWRITER_USERNAME,
  password: process.env.GHOSTWRITER_PASSWORD
});

await gw.authenticate();
const clients = await gw.getClients();
const projects = await gw.getProjects();
```

## Environment Variables

```bash
GHOSTWRITER_URL=https://10.20.10.6/v1/graphql
GHOSTWRITER_USERNAME=klawlikula
GHOSTWRITER_PASSWORD=<password>
```

## Core Methods

| Method | Description |
|--------|-------------|
| `authenticate(user, pass)` | Get JWT token |
| `whoami()` | Current user info |
| `healthCheck()` | Test connectivity |
| `introspectSchema()` | Discover available GraphQL fields |
| `getClients()` | List all clients |
| `getClient(id)` | Client by ID (with projects) |
| `getProjects()` | List all projects |
| `getProject(id)` | Project by ID (with reports, scopes, targets) |
| `getReports(projectId)` | Reports for a project |
| `getFindings(reportId)` | Findings in a report |
| `getSeverities()` | List severity levels (cached) |
| `createReport(projectId, title, opts?)` | Create report in project |
| `updateReport(reportId, updates)` | Update report fields |
| `createFinding(reportId, finding)` | Create single finding |
| `createFindings(reportId, findings)` | Batch create findings |
| `updateFinding(findingId, updates)` | Update existing finding |
| `validateFinding(finding)` | Pre-check finding for issues |
| `auditFindings(reportId, {fix})` | Audit/fix all findings in report |
| `createScope(projectId, name)` | Add scope to project |
| `createTarget(projectId, {ipAddress, hostname, note})` | Add target to project |
| `createOplog(projectId, name)` | Create operation log |
| `createOplogEntry(oplogId, entry)` | Add oplog entry |

## Creating Findings

All rich text fields (description, impact, mitigation, replication_steps, references) are **automatically wrapped in `<p>` tags and sanitized** for DOCX export compatibility.

```javascript
await gw.createFinding(reportId, {
  title: 'SQL Injection in Login',
  severity: 'CRITICAL',
  description: 'The login endpoint is vulnerable to SQL injection.',
  impact: 'Complete authentication bypass and database compromise.',
  mitigation: 'Use parameterized queries or prepared statements.',
  replication_steps: '<p><strong>Steps:</strong></p><p>1. Navigate to login</p><p>2. Enter payload</p>',
  references: '<p>OWASP SQL Injection: https://owasp.org/www-community/attacks/SQL_Injection</p>',
  cvssScore: 9.8,
  cvssVector: 'CVSS:3.1/AV:N/AC:L/PR:N/UI:N/S:U/C:H/I:H/A:H',
  affectedEntities: '/rest/user/login'
});
```

## DOCX Compatibility (Auto-handled)

Ghostwriter's DOCX report generator requires all text in rich text fields to be enclosed in block-level HTML elements (like `<p>`). The client handles this automatically:

1. **Auto-wrapping**: Plain text is wrapped in `<p>` tags
2. **Sanitization**: Backticks, xmlns attributes, double-wrapped paragraphs are cleaned
3. **Newline conversion**: Double newlines become `</p><p>`, single newlines become `<br/>`
4. **Validation**: Use `validateFinding()` to pre-check before submission
5. **Auditing**: Use `auditFindings(reportId, {fix: true})` to fix existing findings

### What NOT to include in finding text:
- Backticks (`` ` ``) — stripped automatically
- Raw xmlns attributes — cleaned automatically
- Bare text without HTML wrapping — wrapped automatically

### Audit Script

```bash
# Audit only (report issues)
REPORT_ID=4 node scripts/audit-report.js

# Audit and auto-fix
REPORT_ID=4 FIX=true node scripts/audit-report.js
```

## Pre-submission Validation

```javascript
const result = gw.validateFinding(finding);
// { valid: true/false, warnings: [...], errors: [...] }
if (!result.valid) {
  console.error('Errors:', result.errors);
}
```

## Schema Discovery

If queries fail with "field not found" errors, run introspection:

```javascript
const fields = await gw.introspectSchema();
```

Or use: `node scripts/introspect-schema.js`

## Self-Signed Certificates

Handled automatically — all HTTPS requests use `rejectUnauthorized: false`.

## Severity Mapping

| Input | Ghostwriter Value |
|-------|-------------------|
| CRITICAL | critical |
| HIGH | high |
| MEDIUM | medium |
| LOW | low |
| MINIMAL | info |
| Informational | info |

## Known Limitations

- **Report creation**: ✅ **WORKING** - Database DEFAULT values fixed (2026-02-23). Reports now create successfully via GraphQL.
- **Client/Project creation**: Requires admin/manager role via web UI; not available through GraphQL for `user` role.
- **Role requirements**: `user` role can only see clients/projects they are assigned to. `manager` role can see all.

## Agent Integration

See `references/INTEGRATION_GUIDE.md` for how pentesting agents (KlawSpecter -> KlawDator -> KlawVenom -> KlawNicler) feed findings into Ghostwriter.

## Scripts

| Script | Description |
|--------|-------------|
| `scripts/test-connection.js` | Quick connection and auth test |
| `scripts/introspect-schema.js` | Discover GraphQL schema fields |
| `scripts/discover-fields.js` | Show fields on key types |
| `scripts/discover-mutations.js` | List available mutations |
| `scripts/audit-report.js` | Audit/fix findings for DOCX compatibility |

## API Docs

- [Ghostwriter Wiki](https://www.ghostwriter.wiki/)
- [GraphQL API](https://www.ghostwriter.wiki/features/graphql-api/)
- See `references/API_REFERENCE.md` for full method docs
