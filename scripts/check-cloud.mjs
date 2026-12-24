import { accountConfig } from '../src/accountConfig.js';
import { appendFileSync } from 'node:fs';

const timeout = 30_000;
async function retry(label, check) {
  for (let attempt = 1; attempt <= 3; attempt++) {
    try {
      await check();
      console.log(`${label}: OK`);
      return;
    } catch (error) {
      console.error(`${label}: attempt ${attempt}/3: ${error.message}`);
      if (attempt === 3) throw error;
      await new Promise(resolve => setTimeout(resolve, 5_000));
    }
  }
}
const apiHeaders = { apikey: accountConfig.publishableKey };

try {
  await retry('Public HTTPS site', async () => {
    const response = await fetch('https://milos-roze.online/', {
      signal: AbortSignal.timeout(timeout), cache: 'no-store',
    });
    if (!response.ok || !response.url.startsWith('https://milos-roze.online/')) {
      throw new Error(`Unexpected site response: HTTP ${response.status}`);
    }
    const html = await response.text();
    if (!html.includes('<div id="root">') || !html.includes('/assets/')) {
      throw new Error('Application HTML is missing');
    }
  });
  await retry('Database query', async () => {
    const response = await fetch(`${accountConfig.url}/rest/v1/rpc/kontur_health`, {
      method: 'POST', headers: { ...apiHeaders, 'Content-Type': 'application/json' },
      body: '{}', signal: AbortSignal.timeout(timeout),
    });
    if (!response.ok) throw new Error(`Database probe returned HTTP ${response.status}`);
    const data = await response.json();
    const checkedAt = Date.parse(data.checked_at);
    // Compare the DB clock to the HTTP server clock, not a possibly skewed PC clock.
    const serverTime = Date.parse(response.headers.get('date'));
    if (data.ok !== true || !Number.isFinite(checkedAt) || !Number.isFinite(serverTime) ||
        Math.abs(serverTime - checkedAt) > 300_000) {
      throw new Error('Database returned an invalid or stale health response');
    }
  });
  await retry('Auth service', async () => {
    const response = await fetch(`${accountConfig.url}/auth/v1/settings`, {
      headers: apiHeaders, signal: AbortSignal.timeout(timeout),
    });
    if (!response.ok) throw new Error(`Auth service returned HTTP ${response.status}`);
    const settings = await response.json();
    if (settings.disable_signup || !settings.external?.email || !settings.mailer_autoconfirm) {
      throw new Error('Username/password registration configuration changed');
    }
  });
  await retry('Anonymous progress access remains blocked', async () => {
    const response = await fetch(`${accountConfig.url}/rest/v1/user_progress?select=user_id&limit=1`, {
      headers: apiHeaders, signal: AbortSignal.timeout(timeout),
    });
    if (![401, 403].includes(response.status)) {
      throw new Error(`Expected access denial, received HTTP ${response.status}`);
    }
    await response.body?.cancel();
  });
  if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY,
    `## Kontur cloud check\n\nPassed at ${new Date().toISOString()}.\n\n` +
    '- Public HTTPS site responds.\n- A real database query succeeded.\n' +
    '- Username/password Auth is available.\n- Anonymous progress access is blocked.\n\n' +
    'No accounts created, no progress modified, no privileged keys used.\n');
} catch (error) {
  console.error(`Cloud check failed: ${error.message}`);
  process.exitCode = 1;
}
