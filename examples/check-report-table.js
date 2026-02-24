#!/usr/bin/env node

/**
 * Check reporting_report table schema
 * Find all NOT NULL columns without DEFAULT values
 */

const https = require('https');

async function checkTable() {
  const url = process.env.GHOSTWRITER_URL || 'https://127.0.0.1:8080/v1/graphql';
  const username = process.env.GHOSTWRITER_USERNAME;
  const password = process.env.GHOSTWRITER_PASSWORD;

  if (!username || !password) {
    console.error('❌ GHOSTWRITER_USERNAME and GHOSTWRITER_PASSWORD required');
    process.exit(1);
  }

  try {
    // Get token
    const loginQuery = `mutation Login { login(username: "${username}", password: "${password}") { token } }`;
    let result = await request(url, loginQuery);
    const token = JSON.parse(result).data.login.token;

    // Query to check all columns in reporting_report table
    // This requires direct database introspection via GraphQL
    const query = `
      query {
        __type(name: "report") {
          fields {
            name
            type {
              name
              kind
              ofType {
                name
                kind
              }
            }
          }
        }
      }
    `;

    result = await request(url, query, token);
    const parsed = JSON.parse(result);

    if (parsed.data.__type) {
      console.log('📋 Report Fields in GraphQL Schema:\n');
      parsed.data.__type.fields.forEach(field => {
        const typeName = field.type.name || field.type.ofType?.name || field.type.kind;
        const required = field.type.kind === 'NON_NULL' ? '(required)' : '';
        console.log(`  ${field.name}: ${typeName} ${required}`);
      });
    }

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

checkTable();
