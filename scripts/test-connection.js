#!/usr/bin/env node
/**
 * Ghostwriter Connection Test
 * Tests connectivity, auth, and basic queries
 *
 * Usage:
 *   GHOSTWRITER_URL='https://host/v1/graphql' \
 *   GHOSTWRITER_USERNAME=user GHOSTWRITER_PASSWORD=pass \
 *   node scripts/test-connection.js
 */

const GhostwriterClient = require('../lib/ghostwriter-client');

async function main() {
  const gw = new GhostwriterClient();

  // 1. Health check
  console.log(`🔌 Testing connection to: ${gw.baseURL}`);
  const healthy = await gw.healthCheck();
  console.log(`  Connection: ${healthy ? '✅' : '❌'}`);
  if (!healthy) process.exit(1);

  // 2. Authentication
  console.log(`\n🔐 Testing authentication...`);
  try {
    await gw.authenticate();
    console.log(`  Auth: ✅`);
  } catch (e) {
    console.log(`  Auth: ❌ ${e.message}`);
    process.exit(1);
  }

  // 3. Whoami
  console.log(`\n👤 User info:`);
  try {
    const me = await gw.whoami();
    console.log(`  Username: ${me.username}`);
    console.log(`  Role: ${me.role}`);
  } catch (e) {
    console.log(`  ⚠️ ${e.message}`);
  }

  // 4. Clients
  console.log(`\n👥 Clients:`);
  try {
    const clients = await gw.getClients();
    console.log(`  Found: ${clients.length}`);
    clients.slice(0, 3).forEach(c => console.log(`  - ${c.codename} (${c.id})`));
  } catch (e) {
    console.log(`  ⚠️ ${e.message}`);
  }

  // 5. Projects
  console.log(`\n📋 Projects:`);
  try {
    const projects = await gw.getProjects();
    console.log(`  Found: ${projects.length}`);
    projects.slice(0, 3).forEach(p => console.log(`  - ${p.codename || p.name} (${p.id})`));
  } catch (e) {
    console.log(`  ⚠️ ${e.message}`);
  }

  console.log(`\n✅ Connection test complete`);
}

main().catch(e => {
  console.error(`❌ ${e.message}`);
  process.exit(1);
});
