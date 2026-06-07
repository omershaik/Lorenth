const API_BASE = import.meta.env.VITE_API_URL || '/api';

class ApiClient {
  constructor() {
    this.base = API_BASE;
  }

  getToken() {
    return localStorage.getItem('lorenth_token');
  }

  setToken(token) {
    localStorage.setItem('lorenth_token', token);
  }

  setRefreshToken(token) {
    localStorage.setItem('lorenth_refresh_token', token);
  }

  clearTokens() {
    localStorage.removeItem('lorenth_token');
    localStorage.removeItem('lorenth_refresh_token');
  }

  async request(path, options = {}) {
    const headers = { 'Content-Type': 'application/json', ...options.headers };
    const token = this.getToken();
    if (token) headers['Authorization'] = `Bearer ${token}`;

    // Add timeout to prevent hanging forever when backend is down
    const timeout = options.timeout || 30000; // 30s default
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), timeout);
    const fetchOptions = { ...options, headers, signal: controller.signal };

    let res;
    try {
      res = await fetch(`${this.base}${path}`, fetchOptions);
    } catch (err) {
      clearTimeout(timeoutId);
      if (err.name === 'AbortError') {
        throw { status: 0, detail: 'Request timed out. Is the backend server running?' };
      }
      throw { status: 0, detail: `Network error: ${err.message}` };
    }
    clearTimeout(timeoutId);

    if (res.status === 401) {
      // Try refresh
      const refreshed = await this.refreshToken();
      if (refreshed) {
        headers['Authorization'] = `Bearer ${this.getToken()}`;
        const retry = await fetch(`${this.base}${path}`, { ...options, headers });
        if (!retry.ok) throw await this.parseError(retry);
        return retry.json();
      }
      this.clearTokens();
      window.location.href = '/login';
      throw new Error('Session expired');
    }

    if (!res.ok) throw await this.parseError(res);
    return res.json();
  }

  async parseError(res) {
    try {
      const body = await res.json();
      return { status: res.status, ...body };
    } catch {
      return { status: res.status, detail: res.statusText };
    }
  }

  async refreshToken() {
    const refreshToken = localStorage.getItem('lorenth_refresh_token');
    if (!refreshToken) return false;
    try {
      const res = await fetch(`${this.base}/auth/refresh`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ refresh_token: refreshToken }),
      });
      if (!res.ok) return false;
      const data = await res.json();
      this.setToken(data.access_token);
      this.setRefreshToken(data.refresh_token);
      return true;
    } catch {
      return false;
    }
  }

  // ─── Auth ───
  register(data) {
    return this.request('/auth/register', { method: 'POST', body: JSON.stringify(data) });
  }

  login(data) {
    return this.request('/auth/token', { method: 'POST', body: JSON.stringify(data) });
  }

  loginGoogle(code) {
    return this.request('/auth/google', { method: 'POST', body: JSON.stringify({ provider: 'google', code }) });
  }

  getMe() {
    return this.request('/auth/me');
  }

  sendPhoneOTP(phone) {
    return this.request('/auth/verify-phone/send', { method: 'POST', body: JSON.stringify({ phone }) });
  }

  verifyPhone(phone, code) {
    return this.request('/auth/verify-phone/check', { method: 'POST', body: JSON.stringify({ phone, code }) });
  }

  updateProfile(name) {
    return this.request('/auth/me', { method: 'PATCH', body: JSON.stringify({ name }) });
  }

  deleteAccount(userId) {
    return this.request('/auth/me', { method: 'DELETE' });
  }

  // ─── Reports ───
  listReports(params = {}) {
    const qs = new URLSearchParams(params).toString();
    return this.request(`/reports?${qs}`);
  }

  getReport(id) {
    return this.request(`/reports/${id}`);
  }

  // Fetch-based SSE for report generation (more control than EventSource)
  async *generateReport(data) {
    const token = this.getToken();
    const headers = {
      'Content-Type': 'application/json',
      'Accept': 'text/event-stream',
    };
    if (token) headers['Authorization'] = `Bearer ${token}`;

    const res = await fetch(`${this.base}/reports`, {
      method: 'POST',
      headers,
      body: JSON.stringify(data),
    });

    if (!res.ok) throw await this.parseError(res);

    yield* this._parseSSEStream(res);
  }

  async *refineReport(reportId, instruction) {
    const token = this.getToken();
    const res = await fetch(`${this.base}/reports/${reportId}/refine`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${token}`,
      },
      body: JSON.stringify({ instruction }),
    });

    if (!res.ok) throw await this.parseError(res);

    yield* this._parseSSEStream(res);
  }

  // Shared SSE stream parser that properly captures event types
  async *_parseSSEStream(res) {
    const reader = res.body.getReader();
    const decoder = new TextDecoder();
    let buffer = '';
    let currentEvent = 'message'; // Default SSE event type

    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });
      const lines = buffer.split('\n');
      buffer = lines.pop(); // Keep incomplete line in buffer

      for (const line of lines) {
        if (line.startsWith('event: ')) {
          currentEvent = line.slice(7).trim();
        } else if (line.startsWith('data: ')) {
          try {
            const parsed = JSON.parse(line.slice(6));
            // Attach the event type to the parsed data
            yield { event: currentEvent, data: parsed };
            currentEvent = 'message'; // Reset for next event
          } catch { }
        }
      }
    }
  }

  // ─── Briefs ───
  listBriefs(params = {}) {
    const qs = new URLSearchParams(params).toString();
    return this.request(`/briefs?${qs}`);
  }

  getBrief(id) {
    return this.request(`/briefs/${id}`);
  }

  forkBrief(id) {
    return this.request(`/briefs/${id}/fork`, { method: 'POST' });
  }

  // ─── Billing ───
  getUsage() {
    return this.request('/billing/usage');
  }

  createCheckout(data) {
    return this.request('/billing/checkout', { method: 'POST', body: JSON.stringify(data) });
  }

  // ─── Exports ───
  exportPDF(reportId) {
    return this.request('/exports/pdf', { method: 'POST', body: JSON.stringify({ report_id: reportId }) });
  }

  exportDOCX(reportId) {
    return this.request('/exports/docx', { method: 'POST', body: JSON.stringify({ report_id: reportId }) });
  }

  exportPPTX(reportId) {
    return this.request('/exports/pptx', { method: 'POST', body: JSON.stringify({ report_id: reportId }) });
  }

  // Unified export method used by ExportPage — routes to the correct endpoint by format
  async exportReport(reportId, format) {
    const exportMeta = await this.request(`/exports/${format}`, {
      method: 'POST',
      body: JSON.stringify({ report_id: reportId }),
    });
    // exportMeta = { export_id, download_url, watermarked, created_at }
    // Fetch the actual file blob from the download URL
    const downloadUrl = `${this.base}/exports/${exportMeta.export_id}/download`;
    const resp = await fetch(downloadUrl, {
      headers: this._authHeaders(),
    });
    if (!resp.ok) throw new Error(`Download failed: ${resp.status}`);
    return resp.blob();
  }

  getExportDownloadUrl(exportId) {
    return `${this.base}/exports/${exportId}/download`;
  }

  _authHeaders() {
    const token = localStorage.getItem('lorenth_token');
    return token ? { Authorization: `Bearer ${token}` } : {};
  }

  // ─── Data ───
  queryData(source, dataset, params = {}) {
    const qs = new URLSearchParams(params).toString();
    return this.request(`/data/${source}/${dataset}?${qs}`);
  }
}

export const api = new ApiClient();
