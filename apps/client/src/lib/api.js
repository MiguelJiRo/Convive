let accessToken = null;
let activeHouseholdId = null;
let onUnauthorized = null;

export function setAccessToken(token) {
  accessToken = token;
}
export function getAccessToken() {
  return accessToken;
}
export function setHouseholdId(id) {
  activeHouseholdId = id;
}
export function setUnauthorizedHandler(fn) {
  onUnauthorized = fn;
}

async function refresh() {
  const r = await fetch('/api/auth/refresh', { method: 'POST', credentials: 'include' });
  if (!r.ok) return false;
  const data = await r.json();
  accessToken = data.accessToken;
  return true;
}

export async function api(path, { method = 'GET', body, formData, headers = {}, household } = {}) {
  const doRequest = async () => {
    const reqHeaders = { ...headers };
    if (accessToken) reqHeaders.Authorization = `Bearer ${accessToken}`;
    const useHousehold = household ?? activeHouseholdId;
    if (useHousehold) reqHeaders['X-Household-Id'] = String(useHousehold);
    const init = { method, credentials: 'include', headers: reqHeaders };
    if (formData) init.body = formData;
    else if (body !== undefined) {
      reqHeaders['Content-Type'] = 'application/json';
      init.body = JSON.stringify(body);
    }
    return fetch(`/api${path}`, init);
  };

  let res = await doRequest();
  if (res.status === 401 && accessToken) {
    const ok = await refresh();
    if (ok) res = await doRequest();
    else if (onUnauthorized) onUnauthorized();
  }
  if (!res.ok) {
    let detail;
    try {
      detail = await res.json();
    } catch {
      detail = { error: res.statusText };
    }
    const err = new Error(detail.error || `http_${res.status}`);
    err.status = res.status;
    err.details = detail.details;
    throw err;
  }
  if (res.status === 204) return null;
  const ct = res.headers.get('content-type') || '';
  if (ct.includes('application/json')) return res.json();
  return res;
}

export async function bootSession() {
  const ok = await refresh();
  if (!ok) return null;
  const me = await api('/auth/me').catch(() => null);
  return me?.user ?? null;
}
