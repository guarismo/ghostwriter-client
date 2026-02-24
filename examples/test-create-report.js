#!/usr/bin/env node

/**
 * Test: Create Report with last_update Fix
 * Verifies that the last_update NOT NULL issue is resolved
 */

const GhostwriterClient = require('../lib/ghostwriter-client');

async function test() {
  const gw = new GhostwriterClient({
    url: process.env.GHOSTWRITER_URL,
    username: process.env.GHOSTWRITER_USERNAME,
    password: process.env.GHOSTWRITER_PASSWORD
  });

  try {
    console.log('🔍 Testing report creation with last_update fix...\n');

    // Authenticate
    console.log('1️⃣  Authenticating...');
    await gw.authenticate();
    console.log('   ✓ Authenticated\n');

    // Get a project to test with
    console.log('2️⃣  Fetching projects...');
    const projects = await gw.getProjects();
    if (projects.length === 0) {
      console.log('   ✗ No projects found');
      return;
    }
    const projectId = projects[0].id;
    console.log(`   ✓ Using project: ${projects[0].codename} (ID: ${projectId})\n`);

    // Create a test report
    console.log('3️⃣  Creating test report...');
    const reportTitle = `Test Report ${new Date().toISOString()}`;
    const report = await gw.createReport(projectId, reportTitle);
    console.log(`   ✓ Report created successfully!`);
    console.log(`   - ID: ${report.id}`);
    console.log(`   - Title: ${report.title}`);
    console.log(`   - Last Updated: ${report.last_update}\n`);

    console.log('✅ TEST PASSED: Report created with last_update field!\n');

  } catch (error) {
    console.error('\n❌ TEST FAILED:');
    console.error(error.message);
    
    // Check if it's the NOT NULL error
    if (error.message.includes('last_update')) {
      console.error('\n⚠️  Error: last_update NOT NULL violation still present!');
      console.error('   The fix may not have been applied correctly.');
    }
  }
}

test();
