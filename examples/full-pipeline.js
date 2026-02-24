#!/usr/bin/env node
/**
 * Full Pipeline Example
 * Connects, authenticates, discovers schema, lists resources, and optionally creates findings
 */

const GhostwriterClient = require('../lib/ghostwriter-client');

async function main() {
  const gw = new GhostwriterClient();

  console.log(`╔══════════════════════════════════════════╗`);
  console.log(`║  Ghostwriter Full Pipeline Test           ║`);
  console.log(`╚══════════════════════════════════════════╝\n`);

  // 1. Connection
  console.log(`1️⃣  Connection`);
  const healthy = await gw.healthCheck();
  console.log(`   ${healthy ? '✅ Online' : '❌ Offline'} — ${gw.baseURL}`);
  if (!healthy) process.exit(1);

  // 2. Auth
  console.log(`\n2️⃣  Authentication`);
  await gw.authenticate();
  const me = await gw.whoami();
  console.log(`   ✅ ${me.username} (${me.role})`);

  // 3. Schema
  console.log(`\n3️⃣  Schema Discovery`);
  try {
    const fields = await gw.introspectSchema();
    const names = fields.map(f => f.name).filter(n => !n.startsWith('__')).sort();
    console.log(`   ${names.length} fields: ${names.slice(0, 10).join(', ')}${names.length > 10 ? '...' : ''}`);
  } catch (e) {
    console.log(`   ⚠️ ${e.message}`);
  }

  // 4. Clients
  console.log(`\n4️⃣  Clients`);
  try {
    const clients = await gw.getClients();
    if (clients.length === 0) {
      console.log(`   (none — create one in Ghostwriter UI)`);
    } else {
      clients.forEach(c => console.log(`   - ${c.codename} (ID: ${c.id})`));
    }
  } catch (e) {
    console.log(`   ⚠️ ${e.message}`);
  }

  // 5. Projects
  console.log(`\n5️⃣  Projects`);
  try {
    const projects = await gw.getProjects();
    if (projects.length === 0) {
      console.log(`   (none)`);
    } else {
      projects.forEach(p => console.log(`   - ${p.codename || p.name} → ${p.client?.codename || 'no client'}`));
    }
  } catch (e) {
    console.log(`   ⚠️ ${e.message}`);
  }

  console.log(`\n✅ Pipeline complete`);
}

main().catch(e => {
  console.error(`\n❌ ${e.message}`);
  process.exit(1);
});
