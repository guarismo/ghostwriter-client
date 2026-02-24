#!/usr/bin/env node

/**
 * Find all insert mutations for reports
 */

const https = require('https');

async function findMutations() {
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
    let token = await request(url, loginQuery);
    token = JSON.parse(token).data.login.token;

    // Find all mutations
    const introspectQuery = `
      query {
        __schema {
          mutationType {
            fields(includeDeprecated: false) {
              name
              description
            }
          }
        }
      }
    `;

    const result = await request(url, introspectQuery, token);
    const parsed = JSON.parse(result);

    console.log('📝 Available mutations:\n');
    parsed.data.__schema.mutationType.fields
      .filter(f => f.name.includes('report') || f.name.includes('insert'))
      .forEach(field => {
        console.log(`  - ${field.name}`);
        if (field.description) console.log(`    ${field.description}`);
      });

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

findMutations();
