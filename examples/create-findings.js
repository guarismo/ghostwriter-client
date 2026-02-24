#!/usr/bin/env node
/**
 * Create Findings in Ghostwriter
 *
 * Usage:
 *   GHOSTWRITER_URL=... GHOSTWRITER_USERNAME=... GHOSTWRITER_PASSWORD=... \
 *   REPORT_ID=<uuid> node examples/create-findings.js
 */

const GhostwriterClient = require('../lib/ghostwriter-client');

async function main() {
  const reportId = process.env.REPORT_ID;
  if (!reportId) {
    console.error('❌ Set REPORT_ID environment variable');
    process.exit(1);
  }

  const gw = new GhostwriterClient();
  await gw.authenticate();
  console.log(`✅ Authenticated\n`);

  const findings = [
    {
      title: 'SQL Injection in Login Form',
      severity: 'CRITICAL',
      description: 'Input validation bypass allows SQL injection via username field',
      impact: 'Full database compromise, credential theft',
      mitigation: 'Use parameterized queries, implement WAF rules'
    },
    {
      title: 'Weak TLS Configuration',
      severity: 'HIGH',
      description: 'Server supports TLS 1.0/1.1 and weak cipher suites',
      impact: 'Man-in-the-middle attacks, encryption downgrade',
      mitigation: 'Disable TLS 1.0/1.1, enforce TLS 1.2+ with strong ciphers'
    },
    {
      title: 'Missing CSRF Protection',
      severity: 'MEDIUM',
      description: 'State-changing endpoints lack CSRF token validation',
      impact: 'Unauthorized actions on behalf of authenticated users',
      mitigation: 'Implement anti-CSRF tokens on all state-changing forms'
    }
  ];

  console.log(`📤 Creating ${findings.length} findings in report ${reportId}...\n`);
  const created = await gw.createFindings(reportId, findings);
  console.log(`\n✅ Created ${created.length}/${findings.length} findings`);
}

main().catch(e => console.error(`❌ ${e.message}`));
