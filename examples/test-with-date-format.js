#!/usr/bin/env node

/**
 * Test: Create Report with DATE format (not ISO 8601)
 * Format: YYYY-MM-DD instead of ISO 8601
 */

const https = require('https');

async function test() {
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
    const token = JSON.parse(result).data.login.token;
    console.log('✓ Got token\n');

    // Get a project
    console.log('📋 Fetching projects...');
    const projectsQuery = `query { project(limit: 1) { id codename } }`;
    result = await rawRequest(url, projectsQuery, token);
    const projectData = JSON.parse(result);
    
    if (!projectData.data.project || projectData.data.project.length === 0) {
      console.error('❌ No projects found');
      return;
    }

    const projectId = projectData.data.project[0].id;
    console.log(`✓ Using project: ${projectData.data.project[0].codename} (ID: ${projectId})\n`);

    // Create report with DATE format (YYYY-MM-DD)
    console.log('🚀 Creating report with last_update (DATE format: YYYY-MM-DD)...');
    
    // Format: YYYY-MM-DD
    const today = new Date().toISOString().split('T')[0]; // "2026-02-24"
    console.log(`   Date: ${today}\n`);

    const createReportMutation = `mutation { 
      insert_report_one(object: {
        projectId: ${projectId}, 
        title: "Test Report ${new Date().toLocaleTimeString()}",
        last_update: "${today}"
      }) { 
        id 
        title 
        projectId 
        last_update 
        creation 
      } 
    }`;

    console.log('📤 Sending mutation...');
    result = await rawRequest(url, createReportMutation, token);
    const parsed = JSON.parse(result);

    if (parsed.errors) {
      console.error('❌ GraphQL Error(s):');
      parsed.errors.forEach(err => {
        console.error(`  - ${err.message}`);
      });
      return;
    }

    if (parsed.data?.insert_report_one) {
      console.log('\n✅ SUCCESS! Report created:\n');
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

test();
