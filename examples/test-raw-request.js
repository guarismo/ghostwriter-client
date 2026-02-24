#!/usr/bin/env node

/**
 * Test: Send Raw GraphQL Request with last_update
 * Bypass any schema validation in our client
 */

const https = require('https');

async function testRawRequest() {
  const url = process.env.GHOSTWRITER_URL || 'https://127.0.0.1:8080/v1/graphql';
  const username = process.env.GHOSTWRITER_USERNAME;
  const password = process.env.GHOSTWRITER_PASSWORD;

  if (!username || !password) {
    console.error('❌ GHOSTWRITER_USERNAME and GHOSTWRITER_PASSWORD required');
    process.exit(1);
  }

  try {
    console.log('🔐 Authenticating...');
    
    // Get token
    const loginQuery = `mutation Login { login(username: "${username}", password: "${password}") { token } }`;
    let result = await rawRequest(url, loginQuery);
    let parsed = JSON.parse(result);
    const token = parsed.data.login.token;
    console.log('✓ Got token\n');

    // Get a project first
    console.log('📋 Fetching projects...');
    const projectsQuery = `query { project(limit: 1) { id codename } }`;
    result = await rawRequest(url, projectsQuery, token);
    parsed = JSON.parse(result);
    
    if (!parsed.data.project || parsed.data.project.length === 0) {
      console.error('❌ No projects found');
      return;
    }

    const projectId = parsed.data.project[0].id;
    console.log(`✓ Using project: ${parsed.data.project[0].codename} (ID: ${projectId})\n`);

    // Now try creating a report with last_update as ISO datetime
    console.log('🚀 Creating report with last_update (ISO datetime)...');
    const now = new Date().toISOString();
    console.log(`   Timestamp: ${now}\n`);

    const createReportMutation = `mutation { 
      insert_report_one(object: {
        projectId: ${projectId}, 
        title: "Test Report ${new Date().toLocaleTimeString()}",
        last_update: "${now}"
      }) { 
        id 
        title 
        projectId 
        last_update 
        creation 
      } 
    }`;

    console.log('📤 Sending mutation...');
    console.log(`Query:\n${createReportMutation}\n`);

    result = await rawRequest(url, createReportMutation, token);
    parsed = JSON.parse(result);

    if (parsed.errors) {
      console.error('❌ GraphQL Error(s):');
      parsed.errors.forEach(err => {
        console.error(`  - ${err.message}`);
        if (err.extensions?.code) console.error(`    Code: ${err.extensions.code}`);
      });
      return;
    }

    if (parsed.data.insert_report_one) {
      console.log('✅ SUCCESS! Report created:\n');
      console.log(JSON.stringify(parsed.data.insert_report_one, null, 2));
    } else {
      console.log('⚠️ Unexpected response:');
      console.log(JSON.stringify(parsed, null, 2));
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
      rejectUnauthorized: false // Accept self-signed certs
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

testRawRequest();
