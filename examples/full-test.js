#!/usr/bin/env node

/**
 * Full Integration Test - All Core Methods
 */

const GhostwriterClient = require('../lib/ghostwriter-client');

async function fullTest() {
  const gw = new GhostwriterClient({
    url: process.env.GHOSTWRITER_URL,
    username: process.env.GHOSTWRITER_USERNAME,
    password: process.env.GHOSTWRITER_PASSWORD
  });

  try {
    console.log('🔐 Authenticating...');
    await gw.authenticate();
    console.log('✓ Authenticated\n');

    // Test 1: Get clients
    console.log('1️⃣  Testing getClients()...');
    const clients = await gw.getClients();
    console.log(`✓ Found ${clients.length} clients\n`);

    // Test 2: Get projects
    console.log('2️⃣  Testing getProjects()...');
    const projects = await gw.getProjects();
    console.log(`✓ Found ${projects.length} projects\n`);

    if (projects.length === 0) {
      console.error('❌ No projects found - cannot continue tests');
      return;
    }

    const projectId = projects[0].id;
    console.log(`📌 Using project: ${projects[0].codename}\n`);

    // Test 3: Get reports for project
    console.log('3️⃣  Testing getReports()...');
    const reports = await gw.getReports(projectId);
    console.log(`✓ Found ${reports.length} reports\n`);

    // Test 4: Create a new report
    console.log('4️⃣  Testing createReport()...');
    const newReport = await gw.createReport(projectId, `Test Report ${Date.now()}`);
    console.log(`✓ Created report!`);
    console.log(`  - ID: ${newReport.id}`);
    console.log(`  - Title: ${newReport.title}`);
    console.log(`  - Last Updated: ${newReport.last_update}\n`);

    const reportId = newReport.id;

    // Test 5: Create a finding
    console.log('5️⃣  Testing createFinding()...');
    const finding = await gw.createFinding(reportId, {
      title: 'Test Finding',
      severity: 'medium',
      description: 'This is a test finding',
      impact: 'Test impact',
      mitigation: 'Test mitigation'
    });
    console.log(`✓ Created finding!`);
    console.log(`  - ID: ${finding.id}`);
    console.log(`  - Title: ${finding.title}\n`);

    // Test 6: Get findings
    console.log('6️⃣  Testing getFindings()...');
    const findings = await gw.getFindings(reportId);
    console.log(`✓ Found ${findings.length} findings in report\n`);

    // Test 7: Update report
    console.log('7️⃣  Testing updateReport()...');
    const updated = await gw.updateReport(reportId, {
      title: `Updated Test Report ${Date.now()}`
    });
    console.log(`✓ Updated report!`);
    console.log(`  - New Title: ${updated.title}\n`);

    console.log('🎉 ALL TESTS PASSED!\n');
    console.log('✅ Ghostwriter skill is fully operational!');

  } catch (error) {
    console.error('❌ Test failed:', error.message);
    process.exit(1);
  }
}

fullTest();
