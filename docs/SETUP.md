# Ghostwriter Client - Setup Guide

## Prerequisites

- Node.js 14+ (Check: `node --version`)
- npm or yarn
- Ghostwriter instance running
- Ghostwriter API credentials (username/password)
- Network access to Ghostwriter GraphQL endpoint

## Installation

### Option 1: npm Package

```bash
npm install ghostwriter-client
```

### Option 2: From GitHub

```bash
git clone https://github.com/yourusername/ghostwriter-client.git
cd ghostwriter-client
npm install
```

### Option 3: Local Development

```bash
git clone <repo-url>
cd ghostwriter-client
npm install

# Test it works
npm test
```

## Configuration

### 1. Set Environment Variables

Create a `.env` file in your project:

```bash
GHOSTWRITER_URL=https://ghostwriter.example.com/v1/graphql
GHOSTWRITER_USERNAME=admin
GHOSTWRITER_PASSWORD=your-password
```

**⚠️ IMPORTANT:** Never commit `.env` to version control!

### 2. Initialize Client

```javascript
const GhostwriterClient = require('ghostwriter-client');

const gw = new GhostwriterClient({
  url: process.env.GHOSTWRITER_URL,
  username: process.env.GHOSTWRITER_USERNAME,
  password: process.env.GHOSTWRITER_PASSWORD
});

// Authenticate
await gw.authenticate();
```

## Connection Troubleshooting

### Test Connection

```bash
GHOSTWRITER_URL='https://localhost:8080/v1/graphql' \
GHOSTWRITER_USERNAME='admin' \
GHOSTWRITER_PASSWORD='password' \
node scripts/test-connection.js
```

### Common Issues

#### SSL Certificate Error
```
Error: self-signed certificate
```

**Solution:** The client automatically accepts self-signed certs. If you need strict validation:

```javascript
const gw = new GhostwriterClient({
  url: process.env.GHOSTWRITER_URL,
  username: process.env.GHOSTWRITER_USERNAME,
  password: process.env.GHOSTWRITER_PASSWORD,
  rejectUnauthorized: true
});
```

#### Connection Refused
```
Error: ECONNREFUSED 127.0.0.1:8080
```

**Solution:** Verify Ghostwriter is running and accessible:
```bash
curl -k https://localhost:8080/v1/graphql
# Should return GraphQL endpoint info
```

#### Authentication Failed
```
Error: Ghostwriter authentication failed: Invalid credentials
```

**Solution:** Verify credentials:
```bash
# Check username/password are correct
# Verify user has API access
# Try login in Ghostwriter web UI
```

## First Run

### 1. Verify Installation

```bash
npm test
```

This runs the full integration test suite.

### 2. Create Your First Report

```bash
node examples/test-create-report.js
```

### 3. Introspect Schema

Discover available fields:

```bash
node scripts/test-schema.js
```

## Usage Patterns

### Pattern 1: Simple Report Creation

```javascript
const gw = new GhostwriterClient({...});
await gw.authenticate();

// Get first project
const projects = await gw.getProjects();
const projectId = projects[0].id;

// Create report
const report = await gw.createReport(
  projectId,
  'Security Assessment Report'
);

console.log(`Created report: ${report.id}`);
```

### Pattern 2: Report with Findings

```javascript
// Create report
const report = await gw.createReport(projectId, 'Pen Test Report');

// Add findings
const findings = [
  {
    title: 'SQL Injection',
    severity: 'critical',
    description: 'Database is vulnerable',
    impact: 'Unauthorized data access',
    mitigation: 'Use parameterized queries'
  },
  {
    title: 'Weak Passwords',
    severity: 'high',
    description: 'User passwords do not meet policy',
    impact: 'Account compromise',
    mitigation: 'Enforce strong password policy'
  }
];

for (const finding of findings) {
  await gw.createFinding(report.id, finding);
}

console.log(`Report ${report.id} updated with ${findings.length} findings`);
```

### Pattern 3: Query and Update

```javascript
// Get existing report
const reports = await gw.getReports(projectId);
const report = reports[0];

// Query findings
const findings = await gw.getFindings(report.id);
console.log(`Report has ${findings.length} findings`);

// Update report status
await gw.updateReport(report.id, {
  title: 'Updated Report Title',
  complete: true
});
```

## Advanced Configuration

### Custom HTTP Options

```javascript
const gw = new GhostwriterClient({
  url: process.env.GHOSTWRITER_URL,
  username: process.env.GHOSTWRITER_USERNAME,
  password: process.env.GHOSTWRITER_PASSWORD,
  timeout: 60000,              // 60 second timeout
  rejectUnauthorized: false    // Accept self-signed certs
});
```

### Using Existing Token

If you have a valid JWT token:

```javascript
const gw = new GhostwriterClient({
  url: process.env.GHOSTWRITER_URL,
  token: process.env.GHOSTWRITER_TOKEN
});

// Skip authentication if token is provided
```

## Integration with Other Tools

### With Express.js

```javascript
const express = require('express');
const GhostwriterClient = require('ghostwriter-client');

const app = express();
const gw = new GhostwriterClient({...});

app.post('/api/reports', async (req, res) => {
  try {
    await gw.authenticate();
    const report = await gw.createReport(
      req.body.projectId,
      req.body.title
    );
    res.json({ success: true, report });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});
```

### With Automation Tools

```javascript
// Import in your automation framework
const GhostwriterClient = require('ghostwriter-client');

// Use in CI/CD pipelines
async function publishFindings(findings) {
  const gw = new GhostwriterClient({...});
  await gw.authenticate();
  
  const report = await gw.createReport(projectId, 'Automated Scan');
  await gw.createFindings(report.id, findings);
}
```

## Performance Tips

### 1. Reuse Client Instance

```javascript
// ✅ Good - reuse connection
const gw = new GhostwriterClient({...});
await gw.authenticate();

const reports = await gw.getReports(projectId);
const project = await gw.getProject(projectId);
```

```javascript
// ❌ Bad - creates new connection each time
async function getReport() {
  const gw = new GhostwriterClient({...});
  await gw.authenticate();
  return await gw.getReports(projectId);
}
```

### 2. Batch Findings

```javascript
// ✅ Good - batch operation
const findings = [
  {...},
  {...},
  {...}
];
await gw.createFindings(reportId, findings);
```

```javascript
// ❌ Slow - multiple requests
for (const finding of findings) {
  await gw.createFinding(reportId, finding);
}
```

## Debugging

### Enable Debug Logging

```javascript
const gw = new GhostwriterClient({...});

// Log all requests
gw.on('request', (query) => {
  console.log('GraphQL Query:', query);
});
```

### Introspect Available Fields

```bash
node examples/check-input-type.js report_insert_input
node examples/check-input-type.js reportedFinding_insert_input
```

### Test GraphQL Directly

```bash
node examples/test-raw-request.js
```

## Next Steps

- Read [SKILL.md](SKILL.md) for complete API reference
- Check [examples/](../examples/) for more use cases
- See [GHOSTWRITER_BLOCKERS.md](GHOSTWRITER_BLOCKERS.md) for known issues
- Join the community for support

## Support

- 📖 [Full Documentation](SKILL.md)
- 🐛 [Report Issues](https://github.com/yourusername/ghostwriter-client/issues)
- 💬 [Discussions](https://github.com/yourusername/ghostwriter-client/discussions)
