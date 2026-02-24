#!/usr/bin/env node

/**
 * Test: Discover report_insert_input fields
 * Find out what fields are actually allowed when creating a report
 */

const https = require('https');

async function introspectReportInput() {
  const url = process.env.GHOSTWRITER_URL || 'https://127.0.0.1:8080/v1/graphql';
  const username = process.env.GHOSTWRITER_USERNAME;
  const password = process.env.GHOSTWRITER_PASSWORD;

  if (!username || !password) {
    console.error('❌ GHOSTWRITER_USERNAME and GHOSTWRITER_PASSWORD required');
    process.exit(1);
  }

  try {
    // First, get token
    console.log('🔐 Authenticating...');
    const loginQuery = `mutation Login { login(username: "${username}", password: "${password}") { token } }`;
    let token = await request(url, loginQuery);
    token = JSON.parse(token).data.login.token;
    console.log('✓ Got token\n');

    // Now introspect the report_insert_input type
    console.log('🔍 Introspecting report_insert_input...\n');
    const introspectQuery = `
      query {
        __type(name: "report_insert_input") {
          name
          inputFields {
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

    const result = await request(url, introspectQuery, token);
    const parsed = JSON.parse(result);

    if (parsed.data.__type) {
      console.log('✅ report_insert_input fields:\n');
      parsed.data.__type.inputFields.forEach(field => {
        const typeName = field.type.name || field.type.ofType?.name || 'unknown';
        const required = field.type.kind === 'NON_NULL' ? '(required)' : '';
        console.log(`  - ${field.name}: ${typeName} ${required}`);
      });
    } else {
      console.log('⚠️ Could not find report_insert_input type');
      console.log(JSON.stringify(parsed, null, 2));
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
      port: parsedUrl.port,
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

introspectReportInput();
