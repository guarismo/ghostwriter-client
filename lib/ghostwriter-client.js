/**
 * Ghostwriter API Client
 * Integration with Specterops Ghostwriter for professional penetration test reporting
 * Zero external dependencies — uses Node built-in http/https modules
 *
 * DOCX Compatibility: All rich text fields (description, impact, mitigation,
 * replication_steps, references) are automatically wrapped in <p> tags and
 * sanitized to prevent DOCX generation errors.
 *
 * GraphQL API: https://www.ghostwriter.wiki/features/graphql-api/
 */

const http = require('http');
const https = require('https');
const { URL } = require('url');

// Rich text fields that must be wrapped in <p> tags for DOCX export
const RICH_TEXT_FIELDS = ['description', 'impact', 'mitigation', 'replication_steps', 'references',
  'hostDetectionTechniques', 'networkDetectionTechniques'];

class GhostwriterClient {
  constructor(options = {}) {
    this.baseURL = options.url || process.env.GHOSTWRITER_URL || 'http://127.0.0.1:8080/v1/graphql';
    this.username = options.username || process.env.GHOSTWRITER_USERNAME;
    this.password = options.password || process.env.GHOSTWRITER_PASSWORD;
    this.token = options.token || process.env.GHOSTWRITER_TOKEN;
    this.authenticated = !!this.token;
    this._severityMap = null;
    this._findingTypeId = null;
  }

  // ─── Authentication ────────────────────────────────────────────────

  async authenticate(username = this.username, password = this.password) {
    if (!username || !password) {
      throw new Error('Username and password required for Ghostwriter authentication');
    }
    const query = `mutation Login { login(username: "${username}", password: "${password}") { token expires } }`;
    try {
      const response = await this._request(query);
      this.token = response.data.login.token;
      this.authenticated = true;
      console.log('✓ Authenticated with Ghostwriter');
      return this.token;
    } catch (error) {
      throw new Error(`Ghostwriter authentication failed: ${error.message}`);
    }
  }

  async whoami() {
    const response = await this._request('query Whoami { whoami { username role expires } }');
    return response.data.whoami;
  }

  // ─── Clients ───────────────────────────────────────────────────────

  async getClients() {
    const query = `query { client { id name codename shortName description address timezone contacts { id email name } } }`;
    const response = await this._request(query);
    return response.data.client || [];
  }

  async getClient(clientId) {
    const query = `query { client(where: {id: {_eq: ${clientId}}}) { id name codename shortName description address timezone contacts { id email name } projects { id codename description startDate endDate } } }`;
    const response = await this._request(query);
    const clients = response.data.client || [];
    return clients.length > 0 ? clients[0] : null;
  }

  // ─── Projects ──────────────────────────────────────────────────────

  async getProjects() {
    const query = `query { project { id codename description startDate endDate complete projectType { id } client { id codename name } } }`;
    const response = await this._request(query);
    return response.data.project || [];
  }

  async getProject(projectId) {
    const query = `query { project(where: {id: {_eq: ${projectId}}}) { id codename description startDate endDate complete client { id codename name } reports { id title complete delivered } scopes { id name } targets { id ipAddress hostname } } }`;
    const response = await this._request(query);
    const projects = response.data.project || [];
    return projects.length > 0 ? projects[0] : null;
  }

  // ─── Reports ───────────────────────────────────────────────────────

  async getReports(projectId) {
    const query = `query { report(where: {projectId: {_eq: ${projectId}}}) { id title complete delivered archived creation last_update project { id codename } findings { id title severityId complete severity { id severity } } } }`;
    const response = await this._request(query);
    return response.data.report || [];
  }

  async createReport(projectId, title, options = {}) {
    // ✅ FIXED: Database now has DEFAULT CURRENT_TIMESTAMP on last_update column
    // Do NOT send last_update in the mutation - GraphQL doesn't expose it as input
    // The database will auto-set it via DEFAULT value
    const fields = [`projectId: ${projectId}`, `title: "${this._escapeString(title)}"`];
    if (options.docxTemplateId) fields.push(`docxTemplateId: ${options.docxTemplateId}`);
    if (options.pptxTemplateId) fields.push(`pptxTemplateId: ${options.pptxTemplateId}`);
    if (options.extraFields) fields.push(`extraFields: ${JSON.stringify(JSON.stringify(options.extraFields))}`);

    // Request last_update and creation in response to verify they were set by database
    const mutation = `mutation { insert_report_one(object: {${fields.join(', ')}}) { id title projectId last_update creation } }`;
    try {
      const response = await this._request(mutation);
      if (!response.data.insert_report_one) {
        throw new Error('No report data returned from mutation');
      }
      return response.data.insert_report_one;
    } catch (error) {
      throw new Error(`Failed to create report: ${error.message}`);
    }
  }

  async updateReport(reportId, updates) {
    const fields = [];
    if (updates.title) fields.push(`title: "${this._escapeString(updates.title)}"`);
    if (updates.complete !== undefined) fields.push(`complete: ${updates.complete}`);
    if (updates.delivered !== undefined) fields.push(`delivered: ${updates.delivered}`);
    if (updates.archived !== undefined) fields.push(`archived: ${updates.archived}`);
    if (updates.last_update) fields.push(`last_update: "${this._escapeString(updates.last_update)}"`);
    if (updates.creation) fields.push(`creation: "${this._escapeString(updates.creation)}"`);

    const mutation = `mutation { update_report_by_pk(pk_columns: {id: ${reportId}}, _set: {${fields.join(', ')}}) { id title last_update } }`;
    const response = await this._request(mutation);
    return response.data.update_report_by_pk;
  }

  // ─── Findings ──────────────────────────────────────────────────────

  async getFindings(reportId) {
    const query = `query { reportedFinding(where: {reportId: {_eq: ${reportId}}}) { id title description impact mitigation severity { id severity } severityId affectedEntities cvssScore cvssVector findingType { id findingType } complete position references replication_steps hostDetectionTechniques networkDetectionTechniques } }`;
    const response = await this._request(query);
    return response.data.reportedFinding || [];
  }

  async createFinding(reportId, finding) {
    const { title, severity, description, impact, mitigation,
            replication_steps, references,
            hostDetectionTechniques, networkDetectionTechniques,
            affectedEntities, cvssScore, cvssVector } = finding;

    const severityId = await this._resolveSeverityId(severity || 'medium');
    const findingTypeId = await this._resolveFindingTypeId();

    const fields = [
      `reportId: ${reportId}`,
      `title: "${this._escapeString(title)}"`,
      `severityId: ${severityId}`,
      `findingTypeId: ${findingTypeId}`,
      `description: "${this._escapeString(this._wrapRichText(this._sanitizeForDocx(description || '')))}"`,
      `impact: "${this._escapeString(this._wrapRichText(this._sanitizeForDocx(impact || '')))}"`,
      `mitigation: "${this._escapeString(this._wrapRichText(this._sanitizeForDocx(mitigation || '')))}"`,
    ];

    if (replication_steps) fields.push(`replication_steps: "${this._escapeString(this._wrapRichText(this._sanitizeForDocx(replication_steps)))}"`);
    if (references) fields.push(`references: "${this._escapeString(this._wrapRichText(this._sanitizeForDocx(references)))}"`);
    if (hostDetectionTechniques) fields.push(`hostDetectionTechniques: "${this._escapeString(this._wrapRichText(this._sanitizeForDocx(hostDetectionTechniques)))}"`);
    if (networkDetectionTechniques) fields.push(`networkDetectionTechniques: "${this._escapeString(this._wrapRichText(this._sanitizeForDocx(networkDetectionTechniques)))}"`);
    if (affectedEntities) fields.push(`affectedEntities: "${this._escapeString(this._sanitizeForDocx(affectedEntities))}"`);
    if (cvssScore !== undefined) fields.push(`cvssScore: ${cvssScore}`);
    if (cvssVector) fields.push(`cvssVector: "${this._escapeString(cvssVector)}"`);

    const mutation = `mutation { insert_reportedFinding_one(object: {${fields.join(', ')}}) { id title severityId } }`;

    try {
      const response = await this._request(mutation);
      return response.data.insert_reportedFinding_one;
    } catch (error) {
      throw new Error(`Failed to create finding: ${error.message}`);
    }
  }

  async createFindings(reportId, findings) {
    const created = [];
    for (const finding of findings) {
      try {
        const result = await this.createFinding(reportId, finding);
        created.push(result);
        console.log(`  ✓ Created finding: ${finding.title}`);
      } catch (error) {
        console.error(`  ✗ Failed to create finding "${finding.title}": ${error.message}`);
      }
    }
    return created;
  }

  async updateFinding(findingId, updates) {
    const fields = [];
    if (updates.title) fields.push(`title: "${this._escapeString(updates.title)}"`);
    if (updates.severity) {
      const sevId = await this._resolveSeverityId(updates.severity);
      fields.push(`severityId: ${sevId}`);
    }
    if (updates.description !== undefined) fields.push(`description: "${this._escapeString(this._wrapRichText(this._sanitizeForDocx(updates.description)))}"`);
    if (updates.impact !== undefined) fields.push(`impact: "${this._escapeString(this._wrapRichText(this._sanitizeForDocx(updates.impact)))}"`);
    if (updates.mitigation !== undefined) fields.push(`mitigation: "${this._escapeString(this._wrapRichText(this._sanitizeForDocx(updates.mitigation)))}"`);
    if (updates.replication_steps !== undefined) fields.push(`replication_steps: "${this._escapeString(this._wrapRichText(this._sanitizeForDocx(updates.replication_steps)))}"`);
    if (updates.references !== undefined) fields.push(`references: "${this._escapeString(this._wrapRichText(this._sanitizeForDocx(updates.references)))}"`);
    if (updates.hostDetectionTechniques !== undefined) fields.push(`hostDetectionTechniques: "${this._escapeString(this._wrapRichText(this._sanitizeForDocx(updates.hostDetectionTechniques)))}"`);
    if (updates.networkDetectionTechniques !== undefined) fields.push(`networkDetectionTechniques: "${this._escapeString(this._wrapRichText(this._sanitizeForDocx(updates.networkDetectionTechniques)))}"`);
    if (updates.affectedEntities !== undefined) fields.push(`affectedEntities: "${this._escapeString(this._sanitizeForDocx(updates.affectedEntities))}"`);
    if (updates.cvssScore !== undefined) fields.push(`cvssScore: ${updates.cvssScore}`);
    if (updates.cvssVector !== undefined) fields.push(`cvssVector: "${this._escapeString(updates.cvssVector)}"`);

    const mutation = `mutation { update_reportedFinding_by_pk(pk_columns: {id: ${findingId}}, _set: {${fields.join(', ')}}) { id title severityId } }`;
    const response = await this._request(mutation);
    return response.data.update_reportedFinding_by_pk;
  }

  // ─── Severity & Finding Types ──────────────────────────────────────

  async getSeverities() {
    if (this._severityMap) return this._severityMap;
    const response = await this._request('query { findingSeverity { id severity } }');
    const severities = response.data.findingSeverity || [];
    this._severityMap = {};
    severities.forEach(s => {
      this._severityMap[s.severity.toLowerCase()] = s.id;
      this._severityMap[s.id] = s.severity;
    });
    return this._severityMap;
  }

  async _resolveSeverityId(severity) {
    const map = await this.getSeverities();
    const nameMap = {
      'CRITICAL': 'critical', 'HIGH': 'high', 'MEDIUM': 'medium',
      'LOW': 'low', 'MINIMAL': 'informational', 'Informational': 'informational',
      'INFO': 'informational',
    };
    const normalized = nameMap[severity] || severity.toLowerCase();
    if (map[normalized]) return map[normalized];
    for (const [key, id] of Object.entries(map)) {
      if (typeof id === 'number' && key.includes(normalized)) return id;
    }
    throw new Error(`Unknown severity: "${severity}". Available: ${Object.keys(map).filter(k => typeof map[k] === 'number').join(', ')}`);
  }

  async _resolveFindingTypeId() {
    if (this._findingTypeId) return this._findingTypeId;
    try {
      const res = await this._request('query { findingType { id findingType } }');
      if (res.data.findingType && res.data.findingType.length > 0) {
        this._findingTypeId = res.data.findingType[0].id;
      }
    } catch { /* ignore */ }
    return this._findingTypeId || 1;
  }

  // ─── Scopes, Targets, Oplogs ───────────────────────────────────────

  async createScope(projectId, name) {
    const mutation = `mutation { insert_scope_one(object: { projectId: ${projectId}, name: "${this._escapeString(name)}" }) { id name } }`;
    const response = await this._request(mutation);
    return response.data.insert_scope_one;
  }

  async createTarget(projectId, { ipAddress, hostname, note }) {
    const fields = [`projectId: ${projectId}`];
    if (ipAddress) fields.push(`ipAddress: "${this._escapeString(ipAddress)}"`);
    if (hostname) fields.push(`hostname: "${this._escapeString(hostname)}"`);
    if (note) fields.push(`note: "${this._escapeString(note)}"`);
    const mutation = `mutation { insert_target_one(object: {${fields.join(', ')}}) { id ipAddress hostname } }`;
    const response = await this._request(mutation);
    return response.data.insert_target_one;
  }

  async createOplog(projectId, name) {
    const mutation = `mutation { insert_oplog_one(object: { projectId: ${projectId}, name: "${this._escapeString(name)}" }) { id name } }`;
    const response = await this._request(mutation);
    return response.data.insert_oplog_one;
  }

  async createOplogEntry(oplogId, entry) {
    const fields = [`oplogId: ${oplogId}`];
    if (entry.description) fields.push(`description: "${this._escapeString(entry.description)}"`);
    if (entry.tool) fields.push(`tool: "${this._escapeString(entry.tool)}"`);
    if (entry.sourceIp) fields.push(`sourceIp: "${this._escapeString(entry.sourceIp)}"`);
    if (entry.destIp) fields.push(`destIp: "${this._escapeString(entry.destIp)}"`);
    if (entry.output) fields.push(`output: "${this._escapeString(entry.output)}"`);
    if (entry.comments) fields.push(`comments: "${this._escapeString(entry.comments)}"`);
    const mutation = `mutation { insert_oplogEntry_one(object: {${fields.join(', ')}}) { id description tool } }`;
    const response = await this._request(mutation);
    return response.data.insert_oplogEntry_one;
  }

  // ─── Utility ───────────────────────────────────────────────────────

  async healthCheck() {
    try {
      await this._request('query Health { __typename }');
      return true;
    } catch {
      return false;
    }
  }

  async introspectSchema() {
    const query = '{ __schema { queryType { fields { name type { name kind } } } } }';
    const response = await this._request(query);
    return response.data.__schema.queryType.fields;
  }

  // ─── Audit & Validation ────────────────────────────────────────────

  /**
   * Validate a finding object before submission.
   * Returns { valid: boolean, warnings: string[], errors: string[] }
   */
  validateFinding(finding) {
    const warnings = [];
    const errors = [];

    if (!finding.title) errors.push('Missing title');
    if (!finding.severity) warnings.push('Missing severity, will default to medium');

    for (const field of RICH_TEXT_FIELDS) {
      const val = finding[field];
      if (!val) continue;

      if (val.includes('`')) warnings.push(`${field} contains backticks — will be stripped`);
      if (val.includes('<p xmlns=')) warnings.push(`${field} contains xmlns paragraph tags — will be cleaned`);
      if (val.match(/<p><p/)) warnings.push(`${field} has double-wrapped paragraphs — will be fixed`);
      if (!val.match(/^<(p|ul|ol|h[1-6]|div|table)/)) warnings.push(`${field} is plain text — will be auto-wrapped in <p> tags`);
    }

    return { valid: errors.length === 0, warnings, errors };
  }

  /**
   * Audit all findings in a report for DOCX compatibility issues.
   * @param {number} reportId
   * @param {object} options - { fix: false } set fix:true to auto-fix
   * @returns {object} { total, clean, issues: [{id, title, problems}], fixed }
   */
  async auditFindings(reportId, options = {}) {
    const findings = await this.getFindings(reportId);
    const results = { total: findings.length, clean: 0, issues: [], fixed: 0 };

    for (const finding of findings) {
      const problems = [];
      const updates = {};

      for (const field of RICH_TEXT_FIELDS) {
        const val = finding[field];
        if (!val || val.trim() === '') continue;

        const sanitized = this._sanitizeForDocx(val);
        const wrapped = this._wrapRichText(sanitized);

        if (wrapped !== val) {
          problems.push(`${field}: needs sanitization/wrapping`);
          updates[field] = wrapped;
        }
      }

      if (problems.length === 0) {
        results.clean++;
      } else {
        results.issues.push({ id: finding.id, title: finding.title, problems });

        if (options.fix && Object.keys(updates).length > 0) {
          try {
            await this.updateFinding(finding.id, updates);
            results.fixed++;
            console.log(`  ✓ Fixed: ${finding.title}`);
          } catch (e) {
            console.error(`  ✗ Failed to fix "${finding.title}": ${e.message}`);
          }
        }
      }
    }

    return results;
  }

  // ─── DOCX Formatting (Private) ────────────────────────────────────

  /**
   * Sanitize text for DOCX compatibility.
   * Strips backticks, fixes xmlns tags, prevents double-wrapping,
   * converts newlines to proper HTML structure.
   * @private
   */
  _sanitizeForDocx(text) {
    if (!text) return '';
    let clean = text;

    // Strip backticks
    clean = clean.replace(/`/g, '');

    // Remove xmlns paragraph tags, keep content
    clean = clean.replace(/<p\s+xmlns="[^"]*">/g, '<p>');

    // Fix double-wrapped paragraphs: <p><p> → <p>
    clean = clean.replace(/<p>\s*<p>/g, '<p>');
    clean = clean.replace(/<\/p>\s*<\/p>/g, '</p>');

    // Convert double newlines to paragraph breaks (if not already HTML)
    if (!clean.includes('<p>')) {
      clean = clean.replace(/\n\n+/g, '</p><p>');
      clean = clean.replace(/\n/g, '<br/>');
    }

    return clean.trim();
  }

  /**
   * Wrap text in <p> tags if not already in a block-level element.
   * Ghostwriter's DOCX generator requires all text to be enclosed
   * in paragraph or other block items.
   * @private
   */
  _wrapRichText(text) {
    if (!text || text.trim() === '') return '';
    const trimmed = text.trim();

    // Already wrapped in a block-level element
    if (trimmed.match(/^<(p|ul|ol|h[1-6]|div|table|blockquote)/i)) {
      return trimmed;
    }

    return `<p>${trimmed}</p>`;
  }

  // ─── GraphQL Transport (Private) ──────────────────────────────────

  /**
   * Make authenticated GraphQL request using Node built-in http/https
   * @private
   */
  async _request(query, variables = {}) {
    const url = new URL(this.baseURL);
    const isHttps = url.protocol === 'https:';
    const transport = isHttps ? https : http;

    const payload = JSON.stringify({ query, variables });

    const headers = {
      'Content-Type': 'application/json',
      'Content-Length': Buffer.byteLength(payload),
    };
    if (this.token) {
      headers['Authorization'] = `Bearer ${this.token}`;
    }

    const options = {
      hostname: url.hostname,
      port: url.port || (isHttps ? 443 : 80),
      path: url.pathname,
      method: 'POST',
      headers,
      timeout: 10000,
    };

    if (isHttps) {
      options.rejectUnauthorized = false;
    }

    return new Promise((resolve, reject) => {
      const req = transport.request(options, (res) => {
        let data = '';
        res.on('data', (chunk) => { data += chunk; });
        res.on('end', () => {
          try {
            const json = JSON.parse(data);
            if (json.errors && json.errors.length > 0) {
              const msg = json.errors[0].message;
              if (msg.includes('field') && msg.includes('not found')) {
                return reject(new Error(`GraphQL Schema Error: ${msg} — Run introspectSchema() to discover actual fields.`));
              }
              return reject(new Error(msg));
            }
            resolve(json);
          } catch (e) {
            reject(new Error(`Failed to parse response: ${data.slice(0, 200)}`));
          }
        });
      });
      req.on('error', reject);
      req.on('timeout', () => { req.destroy(); reject(new Error('Request timed out')); });
      req.write(payload);
      req.end();
    });
  }

  /**
   * Escape string for GraphQL query embedding.
   * @private
   */
  _escapeString(str) {
    if (!str) return '';
    return str
      .replace(/\\/g, '\\\\')
      .replace(/"/g, '\\"')
      .replace(/\n/g, '\\n')
      .replace(/\r/g, '\\r')
      .slice(0, 5000);
  }
}

module.exports = GhostwriterClient;
