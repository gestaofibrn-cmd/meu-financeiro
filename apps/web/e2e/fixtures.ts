import { test as base, expect } from '@playwright/test';

export const test = base.extend({
  page: async ({ page }, use) => {
    await page.route('https://lnxgsvukxkrtmrbnainy.supabase.co/rest/v1/finance_snapshots**', async (route) => {
      if (route.request().method() === 'GET') {
        await route.fulfill({
          status: 200,
          contentType: 'application/json',
          headers: { 'content-range': '0-0/1' },
          body: JSON.stringify({ payload: { accounts: [], categories: [], transactions: [], settings: [], connections: [], syncLogs: [] }, revision: 1 }),
        });
      } else {
        await route.fulfill({ status: 204, body: '' });
      }
    });
    await page.goto('/');
    await page.evaluate(() => {
      const user = { id: '00000000-0000-4000-8000-000000000001', email: 'e2e@example.test', app_metadata: {}, user_metadata: {}, aud: 'authenticated', created_at: new Date().toISOString() };
      const payload = btoa(JSON.stringify({ sub: user.id, email: user.email, role: 'authenticated', exp: Math.floor(Date.now() / 1000) + 3600 }))
        .replace(/=/g, '').replace(/\+/g, '-').replace(/\//g, '_');
      const session = {
        access_token: `e30.${payload}.e2e-signature`, refresh_token: 'e2e-refresh-token', token_type: 'bearer',
        expires_in: 3600, expires_at: Math.floor(Date.now() / 1000) + 3600, user,
      };
      sessionStorage.setItem('sb-lnxgsvukxkrtmrbnainy-auth-token', JSON.stringify(session));
    });
    await page.reload();
    await use(page);
  },
});

export { expect };
