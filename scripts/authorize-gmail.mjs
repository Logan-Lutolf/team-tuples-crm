import { createServer } from 'node:http';
import { createHash, randomBytes, timingSafeEqual } from 'node:crypto';
import { mkdir } from 'node:fs/promises';
import { googleTrackingSettings, mailboxStatePaths, writePrivateJson, requestJson, confirmGmailAccount,
    GMAIL_SCOPE, GOOGLE_TOKEN_URL } from '../lib/google-workspace-cc-connector.mjs';

// Run locally in a terminal, using a Google Desktop OAuth client. No public callback or CRM route is exposed.
async function authorize() {
    const settings = googleTrackingSettings();
    const state = randomBytes(32).toString('base64url');
    const verifier = randomBytes(48).toString('base64url');
    let resolveCallback;
    const callback = new Promise(resolve => { resolveCallback = resolve; });
    let completed = false;
    const server = createServer((request, response) => {
        response.setHeader('Cache-Control', 'no-store');
        response.setHeader('Content-Type', 'text/plain; charset=utf-8');
        response.setHeader('Referrer-Policy', 'no-referrer');
        let url;
        try { url = new URL(request.url, 'http://127.0.0.1'); }
        catch { response.writeHead(400).end('Invalid callback URL.'); return; }
        if (request.method !== 'GET' || url.pathname !== '/oauth2callback') { response.writeHead(404).end('Not found'); return; }
        const supplied = url.searchParams.get('state') ?? '';
        const hash = value => createHash('sha256').update(value).digest();
        if (url.searchParams.getAll('state').length !== 1 || !timingSafeEqual(hash(supplied), hash(state)) || completed) { response.writeHead(400).end('Invalid authorization state.'); return; }
        const code = url.searchParams.get('code');
        completed = true;
        response.end(code ? 'Authorization received. Return to the terminal to confirm the mailbox.' : 'Authorization was not granted. Return to the terminal.');
        resolveCallback(code);
    });
    server.requestTimeout = 10_000;
    await new Promise((resolve, reject) => {
        server.once('error', reject);
        server.listen(0, '127.0.0.1', resolve);
    });
    const redirectUri = `http://127.0.0.1:${server.address().port}/oauth2callback`;
    const authUrl = new URL('https://accounts.google.com/o/oauth2/v2/auth');
    for (const [name, value] of Object.entries({ client_id: settings.clientId, redirect_uri: redirectUri, response_type: 'code',
        scope: GMAIL_SCOPE, access_type: 'offline', prompt: 'consent', login_hint: settings.mailbox,
        state, code_challenge: createHash('sha256').update(verifier).digest('base64url'), code_challenge_method: 'S256' })) {
        authUrl.searchParams.set(name, value);
    }
    console.log(`Open this URL on THIS computer and sign in to the tracking mailbox:\n${authUrl.href}`);
    const timeout = setTimeout(() => { if (!completed) { completed = true; resolveCallback(null); } }, 300_000);
    try {
        const code = await callback;
        if (!code) throw Error('Google authorization was denied or timed out. Run this command again.');
        const token = await requestJson(GOOGLE_TOKEN_URL, { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
            body: new URLSearchParams({ grant_type: 'authorization_code', code, client_id: settings.clientId,
                client_secret: settings.clientSecret, redirect_uri: redirectUri, code_verifier: verifier }).toString() }, 'Google authorization');
        const scopes = typeof token.scope === 'string' ? token.scope.split(' ') : [];
        if (typeof token.access_token !== 'string' || typeof token.refresh_token !== 'string' || !token.refresh_token || !scopes.includes(GMAIL_SCOPE)) {
            throw Error('Google did not grant offline metadata access. Confirm the client, consent and admin approval, then authorize again.');
        }
        await confirmGmailAccount(token.access_token, settings);
        await mkdir(settings.stateDirectory, { recursive: true, mode: 0o700 });
        const path = mailboxStatePaths(settings).credentials;
        await writePrivateJson(path, { clientId: settings.clientId, mailbox: settings.mailbox, refreshToken: token.refresh_token, scopes });
        console.log(`Tracking mailbox authorization saved privately to ${path}. Refresh tokens are not printed.`);
    } finally {
        clearTimeout(timeout);
        await new Promise(resolve => { server.close(resolve); server.closeAllConnections(); });
    }
}

try { await authorize(); }
catch (error) { console.error(error instanceof Error ? error.message : 'Gmail authorization failed.'); process.exitCode = 1; }
