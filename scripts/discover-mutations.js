#!/usr/bin/env node
const GW = require('../lib/ghostwriter-client');

async function run() {
  const gw = new GW();
  await gw.authenticate();

  // Get all mutation fields
  const q = `{ __schema { mutationType { fields { name } } } }`;
  const res = await gw._request(q);
  const names = res.data.__schema.mutationType.fields.map(f => f.name).sort();

  console.log('=== Insert Mutations ===');
  names.filter(n => n.startsWith('insert_')).forEach(n => console.log('  ' + n));

  // Discover required fields for client and project
  for (const type of ['client', 'project', 'report']) {
    console.log(`\n=== ${type} input fields ===`);
    try {
      const tq = `{ __type(name: "${type}_insert_input") { inputFields { name type { name kind ofType { name kind } } } } }`;
      const tr = await gw._request(tq);
      if (tr.data.__type && tr.data.__type.inputFields) {
        tr.data.__type.inputFields.sort((a,b) => a.name.localeCompare(b.name)).forEach(f => {
          const t = f.type.name || f.type.kind + (f.type.ofType ? `<${f.type.ofType.name || f.type.ofType.kind}>` : '');
          console.log(`  ${f.name} (${t})`);
        });
      } else {
        console.log('  (type not found)');
      }
    } catch (e) {
      console.log(`  Error: ${e.message}`);
    }
  }
}

run().catch(e => console.error(`❌ ${e.message}`));
