#!/usr/bin/env node
/**
 * Ghostwriter Schema Introspection
 * Discovers available GraphQL fields and types
 *
 * Usage:
 *   GHOSTWRITER_URL='https://host/v1/graphql' \
 *   GHOSTWRITER_USERNAME=user GHOSTWRITER_PASSWORD=pass \
 *   node scripts/introspect-schema.js
 */

const GhostwriterClient = require('../lib/ghostwriter-client');

async function main() {
  const gw = new GhostwriterClient();

  console.log(`🔌 Connecting to: ${gw.baseURL}`);
  if (!(await gw.healthCheck())) {
    console.error(`❌ Cannot connect`);
    process.exit(1);
  }
  console.log(`✓ Connected\n`);

  console.log(`🔐 Authenticating...`);
  await gw.authenticate();
  console.log(`✓ Authenticated\n`);

  console.log(`🔍 Introspecting schema...\n`);
  const fields = await gw.introspectSchema();

  console.log(`📋 Query Root Fields (${fields.length}):\n`);
  fields
    .sort((a, b) => a.name.localeCompare(b.name))
    .forEach(f => {
      const type = f.type.name || f.type.kind;
      console.log(`  ${f.name.padEnd(35)} ${type}`);
    });

  console.log(`\n✅ Done`);
}

main().catch(e => {
  console.error(`❌ ${e.message}`);
  process.exit(1);
});
