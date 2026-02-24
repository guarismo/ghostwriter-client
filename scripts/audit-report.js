#!/usr/bin/env node
/**
 * Audit a Ghostwriter report for DOCX compatibility issues.
 *
 * Usage:
 *   REPORT_ID=4 node scripts/audit-report.js          # audit only
 *   REPORT_ID=4 FIX=true node scripts/audit-report.js  # audit + auto-fix
 */

const GW = require('../lib/ghostwriter-client');

async function main() {
  const reportId = process.env.REPORT_ID;
  if (!reportId) {
    console.error('Set REPORT_ID environment variable');
    process.exit(1);
  }

  const fix = process.env.FIX === 'true';

  const gw = new GW();
  await gw.authenticate();

  console.log(`Auditing report ${reportId}${fix ? ' (auto-fix enabled)' : ''}...\n`);

  const results = await gw.auditFindings(parseInt(reportId), { fix });

  console.log('\n=== Audit Results ===');
  console.log(`Total findings: ${results.total}`);
  console.log(`Clean: ${results.clean}`);
  console.log(`With issues: ${results.issues.length}`);
  if (fix) console.log(`Fixed: ${results.fixed}`);

  if (results.issues.length > 0 && !fix) {
    console.log('\nIssues found:');
    for (const issue of results.issues) {
      console.log(`\n  ${issue.title} (ID: ${issue.id})`);
      for (const p of issue.problems) {
        console.log(`    - ${p}`);
      }
    }
    console.log('\nRun with FIX=true to auto-fix all issues.');
  }
}

main().catch(e => console.error(`Error: ${e.message}`));
