#!/usr/bin/env node

/**
 * Check Specific GraphQL Input Type
 * Usage: node check-input-type.js report_insert_input
 * Or: GHOSTWRITER_URL=... USERNAME=... PASSWORD=... node check-input-type.js report_insert_input
 */

const https = require('https');

const inputType = process.argv[2] || 'report_insert_input';

async function checkInputType() {
  const url = process.env.GHOSTWRITER_URL || 'https://127.0.0.1:8080/v1/graphql';
  const username = process.env.GHOSTWRITER_USERNAME;
  const password = process.env.GHOSTWRITER_PASSWORD;

  if (!username || !password) {
    console.error('❌ Missing GHOSTWRITER_USERNAME and GHOSTWRITER_PASSWORD');
    process.exit(1);
  }

  try {
    console.log(`🔐 Authenticating...\n`);
    
    // Get token
    const loginQuery = `mutation Login { login(username: "${username}", password: "${password}") { token } }`;
    let result = await request(url, loginQuery);
    const token = JSON.parse(result).data.login.token;
    console.log('✓ Got token\n');

    // Introspect the input type
    console.log(`🔍 Checking input type: "${inputType}"\n`);
    
    const introspectQuery = `
      query {
        __type(name: "${inputType}") {
          name
          kind
          inputFields {
            name
            description
            type {
              name
              kind
              ofType {
                name
                kind
              }
            }
            isDeprecated
          }
        }
      }
    `;

    result = await request(url, introspectQuery, token);
    const parsed = JSON.parse(result);

    if (parsed.errors) {
      console.error('❌ GraphQL Errors:');
      parsed.errors.forEach(err => console.error(`  - ${err.message}`));
      return;
    }

    const type = parsed.data.__type;
    
    if (!type) {
      console.error(`❌ Type "${inputType}" not found`);
      return;
    }

    console.log(`✅ Input Type: ${type.name} (${type.kind})\n`);
    console.log('📋 Available Fields:\n');

    type.inputFields.forEach(field => {
      const typeName = field.type.name || field.type.ofType?.name || field.type.kind;
      const required = field.type.kind === 'NON_NULL' ? ' (REQUIRED)' : '';
      console.log(`  ${field.name}: ${typeName}${required}`);
      if (field.description) console.log(`    └─ ${field.description}`);
    });

    console.log(`\n✅ Total fields: ${type.inputFields.length}\n`);

  } catch (error) {
    console.error('❌ Error:', error.message);
  }
}

async function request(url, query, token = null) {
  return new Promise((resolve, reject) => {
    const parsedUrl = new URL(url);
    
    const options = {
      hostname: parsedUrl.hostname,
      port: parsedUrl.port || 443,
      path: parsedUrl.pathname,
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      rejectUnauthorized: false
    };

    if (token) {
      options.headers['Authorization'] = `Bearer ${token}`;
    }

    const req = https.request(options, (res) => {
      let data = '';
      res.on('data', chunk => data += chunk);
      res.on('end', () => resolve(data));
    });

    req.on('error', reject);
    req.write(JSON.stringify({ query }));
    req.end();
  });
}

checkInputType();
