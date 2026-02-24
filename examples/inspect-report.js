#!/usr/bin/env node

/**
 * Inspect: Get fields from existing report
 * See what fields are actually available and their format
 */

const https = require('https');

async function inspect() {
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
    let result = await rawRequest(url, loginQuery);
    const token = JSON.parse(result).data.login.token;

    // Get all fields from an existing report
    const query = `query { report(limit: 1) { id title projectId creation last_update complete delivered archived docxTemplateId pptxTemplateId extraFields } }`;
    result = await rawRequest(url, query, token);
    const parsed = JSON.parse(result);

    if (parsed.data.report && parsed.data.report.length > 0) {
      const report = parsed.data.report[0];
      console.log('✅ Existing Report Fields:\n');
      Object.entries(report).forEach(([key, value]) => {
        const type = typeof value;
        const display = value === null ? 'null' : value;
        console.log(`  ${key}: ${display} (${type})`);
      });
      
      console.log('\n📝 For new reports, you need:');
      console.log('  - projectId (required)');
      console.log('  - title (required)');
      console.log(`  - last_update format should be: "${report.last_update}"`);
      console.log(`  - creation format should be: "${report.creation}"`);
    } else {
      console.log('❌ No reports found to inspect');
    }

  } catch (error) {
    console.error('❌ Error:', error.message);
  }
}

async function rawRequest(url, query, token = null) {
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

inspect();
