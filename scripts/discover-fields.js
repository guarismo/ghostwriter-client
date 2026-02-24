#!/usr/bin/env node
/**
 * Discover actual field names for client, project, report, and finding types
 */
const GW = require('../lib/ghostwriter-client');

async function run() {
  const gw = new GW();
  await gw.authenticate();

  // 1. Get all query root fields
  console.log('=== Query Root Fields ===');
  const rootFields = await gw.introspectSchema();
  rootFields.filter(f => !f.name.startsWith('__')).sort((a,b) => a.name.localeCompare(b.name)).forEach(f => {
    console.log(`  ${f.name} (${f.type.name || f.type.kind})`);
  });

  // 2. Discover fields on key types
  const types = ['client', 'project', 'report', 'reportedFinding'];
  for (const typeName of types) {
    console.log(`\n=== Fields on "${typeName}" ===`);
    try {
      const q = `{ __type(name: "${typeName}") { fields { name type { name kind } } } }`;
      const res = await gw._request(q);
      if (res.data.__type && res.data.__type.fields) {
        res.data.__type.fields.sort((a,b) => a.name.localeCompare(b.name)).forEach(f => {
          console.log(`  ${f.name} (${f.type.name || f.type.kind})`);
        });
      } else {
        console.log(`  (type not found)`);
      }
    } catch (e) {
      console.log(`  Error: ${e.message}`);
    }
  }
}

run().catch(e => console.error(`❌ ${e.message}`));
