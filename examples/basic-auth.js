#!/usr/bin/env node
/**
 * Basic Ghostwriter Authentication Example
 */

const GhostwriterClient = require('../lib/ghostwriter-client');

async function main() {
  const gw = new GhostwriterClient();

  // Authenticate
  await gw.authenticate();
  console.log(`✅ Authenticated`);

  // Who am I?
  const me = await gw.whoami();
  console.log(`👤 ${me.username} (${me.role})`);

  // List clients
  const clients = await gw.getClients();
  console.log(`\n👥 ${clients.length} client(s)`);
  clients.forEach(c => console.log(`  - ${c.codename}`));

  // List projects
  const projects = await gw.getProjects();
  console.log(`\n📋 ${projects.length} project(s)`);
  projects.forEach(p => console.log(`  - ${p.codename || p.name} (client: ${p.client?.codename || 'N/A'})`));
}

main().catch(e => console.error(`❌ ${e.message}`));
