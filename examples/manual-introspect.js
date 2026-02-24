#!/usr/bin/env node

/**
 * Manual Schema Introspection
 * Use: GHOSTWRITER_URL=... GHOSTWRITER_USERNAME=... GHOSTWRITER_PASSWORD=... node manual-introspect.js
 */

const GhostwriterClient = require('../lib/ghostwriter-client');

async function introspect() {
  const gw = new GhostwriterClient({
    url: process.env.GHOSTWRITER_URL,
    username: process.env.GHOSTWRITER_USERNAME,
    password: process.env.GHOSTWRITER_PASSWORD
  });

  try {
    console.log('🔐 Authenticating...');
    await gw.authenticate();
    console.log('✓ Authenticated\n');

    console.log('🔍 Introspecting GraphQL schema...\n');
    const fields = await gw.introspectSchema();

    console.log('📋 Available Query Fields:\n');
    fields.forEach(field => {
      const typeName = field.type.name || field.type.kind || 'unknown';
      console.log(`  - ${field.name}: ${typeName}`);
    });

    console.log(`\n✅ Found ${fields.length} query fields\n`);

  } catch (error) {
    console.error('❌ Error:', error.message);
  }
}

introspect();
