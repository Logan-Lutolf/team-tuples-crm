import { createHash, timingSafeEqual } from 'node:crypto';
import { mkdir, open, readFile, rename, unlink, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { validEmail } from './email-contacts.ts';

export const VERIFIED_SENDER_HEADER = 'X-CRM-Verified-Sender';
export const GMAIL_SCOPE = 'https://www.googleapis.com/auth/gmail.metadata';
const GMAIL_ROOT = 'https://gmail.googleapis.com/gmail/v1/users/me';
export const GOOGLE_TOKEN_URL = 'https://oauth2.googleapis.com/token';

export function googleTrackingSettings(env = process.env) {
    const mailbox = env.EMAIL_TRACKING_CC_ADDRESS?.trim().toLowerCase() ?? '';
    const clientId = env.GMAIL_CLIENT_ID?.trim() ?? '';
    const clientSecret = env.GMAIL_CLIENT_SECRET ?? '';
    const webhookSecret = env.EMAIL_TRACKING_WEBHOOK_SECRET ?? '';
    const senderProof = env.GMAIL_VERIFIED_SENDER_SECRET ?? '';
    if (!validEmail(mailbox) || mailbox.endsWith('.invalid') || mailbox.endsWith('@your-tenant.onmicrosoft.com')) {
        throw Error('Set EMAIL_TRACKING_CC_ADDRESS to the real Google Workspace tracking mailbox.');
    }
    if (!/^[a-zA-Z0-9._-]+\.apps\.googleusercontent\.com$/.test(clientId) || !clientSecret.trim()) {
        throw Error('Set GMAIL_CLIENT_ID and GMAIL_CLIENT_SECRET from a Google Desktop OAuth client.');
    }
    if (webhookSecret.length < 32 || senderProof.length < 32 || webhookSecret === senderProof) {
        throw Error('Use different random secrets of at least 32 characters for EMAIL_TRACKING_WEBHOOK_SECRET and GMAIL_VERIFIED_SENDER_SECRET.');
    }
    let endpoint;
    try { endpoint = new URL(env.EMAIL_TRACKING_SYNC_URL); } catch { throw Error('Set EMAIL_TRACKING_SYNC_URL to the CRM /api/email-tracking endpoint.'); }
    const local = ['localhost', '127.0.0.1', '[::1]'].includes(endpoint.hostname);
    if ((endpoint.protocol !== 'https:' && !(local && endpoint.protocol === 'http:')) || endpoint.username ||
        endpoint.password || endpoint.search || endpoint.hash || endpoint.pathname !== '/api/email-tracking') {
        throw Error('Use an HTTPS /api/email-tracking URL (HTTP is allowed only for localhost).');
    }
    return { mailbox, clientId, clientSecret, webhookSecret, senderProof, endpoint: endpoint.href,
        stateDirectory: resolve(env.EMAIL_TRACKING_STATE_DIRECTORY || '.local/cc-tracking') };
}

export function mailboxStatePaths(settings) {
    const hash = value => createHash('sha256').update(JSON.stringify(value)).digest('hex');
    const account = hash(['google', settings.clientId, settings.mailbox]);
    const destination = hash(['google', settings.clientId, settings.mailbox, settings.endpoint]);
    return { credentials: resolve(settings.stateDirectory, `${account}.oauth.json`),
        state: resolve(settings.stateDirectory, `${destination}.json`), lock: resolve(settings.stateDirectory, `${destination}.lock`) };
}

export async function writePrivateJson(path, value) {
    const temporary = `${path}.${process.pid}.tmp`;
    await writeFile(temporary, JSON.stringify(value), { mode: 0o600 });
    await rename(temporary, path);
}

export async function requestJson(url, options, service, allowNotFound = false) {
    let response;
    try { response = await fetch(url, { ...options, redirect: 'error', signal: AbortSignal.timeout(20_000) }); }
    catch { throw Error(`${service} request failed or timed out. Retry the job later.`); }
    // Provider bodies can contain tokens or personal data. Never print them or credential-bearing URLs.
    if (allowNotFound && response.status === 404) return null;
    if (!response.ok) throw Error(`${service} returned HTTP ${response.status}. Check authorization/configuration; progress is retained.`);
    try { return await response.json(); } catch { throw Error(`${service} returned invalid JSON.`); }
}

export async function confirmGmailAccount(accessToken, settings) {
    const profile = await requestJson(`${GMAIL_ROOT}/profile`, { headers: { Authorization: `Bearer ${accessToken}` } }, 'Gmail profile');
    if (typeof profile.emailAddress !== 'string' || profile.emailAddress.toLowerCase() !== settings.mailbox) {
        throw Error('The authorized Google account does not match EMAIL_TRACKING_CC_ADDRESS. Authorize the actual tracking mailbox.');
    }
    if (typeof profile.historyId !== 'string' || !/^\d+$/.test(profile.historyId)) throw Error('Gmail returned an invalid history identifier.');
    return profile;
}

function singleHeader(headers, name, required = true) {
    const values = headers.filter(h => typeof h.name === 'string' && h.name.toLowerCase() === name.toLowerCase());
    if (values.length === 0 && !required) return '';
    if (values.length !== 1 || typeof values[0].value !== 'string') throw Error('Missing or duplicate header in a verified Gmail message.');
    const value = values[0].value.replace(/\r?\n[ \t]+/g, ' ');
    if (value.length > 65536 || /[\r\n\0]/.test(value)) throw Error('Invalid header in a verified Gmail message.');
    return value.trim();
}

// Handle common RFC mailbox lists, including quoted display-name commas and comments.
// Unsupported group syntax fails closed instead of guessing a recipient identity.
export function parseAddressList(value) {
    if (!value) return [];
    const parts = [];
    let current = '', quoted = false, escaped = false, angle = false, comments = 0;
    for (const character of value) {
        if (escaped) { if (!comments) current += character; escaped = false; continue; }
        if (character === '\\' && (quoted || comments)) { if (!comments) current += character; escaped = true; continue; }
        if (character === '"' && !comments) quoted = !quoted;
        if (!quoted) {
            if (character === '(') comments++;
            if (character === ')') { if (!comments) throw Error('Invalid address list in a verified Gmail message.'); comments--; }
            if (!comments) {
                if (character === '<') { if (angle) throw Error('Invalid address list in a verified Gmail message.'); angle = true; }
                if (character === '>') { if (!angle) throw Error('Invalid address list in a verified Gmail message.'); angle = false; }
                if (character === ',' && !angle) { parts.push(current); current = ''; continue; }
                if ((character === ':' || character === ';') && !angle) throw Error('Group address syntax is not supported for CC tracking.');
            }
        }
        // Discard comments, which are display annotations rather than email addresses.
        if (!comments && character !== ')') current += character;
    }
    if (quoted || escaped || angle || comments) throw Error('Unbalanced address list in a verified Gmail message.');
    parts.push(current);
    if (parts.length > 500) throw Error('Too many recipients in a verified Gmail message.');
    return parts.map(part => {
        const match = part.trim().match(/^(?:[^<>]*<([^<>]+)>|([^<>]+))$/);
        const address = (match?.[1] ?? match?.[2] ?? '').trim().toLowerCase();
        if (!validEmail(address)) throw Error('Invalid email address in a verified Gmail message.');
        return address;
    });
}

export function trackedMetadata(message, settings, now = Date.now()) {
    if (!Array.isArray(message.labelIds) || !Array.isArray(message.payload?.headers)) throw Error('Gmail returned invalid message metadata.');
    if (message.labelIds.includes('DRAFT')) return { skipped: 'draft' };
    if (!message.labelIds.includes('INBOX')) return { skipped: 'notInInbox' };
    const headers = message.payload.headers;
    const proofs = headers.filter(h => typeof h.name === 'string' && h.name.toLowerCase() === VERIFIED_SENDER_HEADER.toLowerCase());
    const hash = value => createHash('sha256').update(value).digest();
    if (proofs.length !== 1 || typeof proofs[0].value !== 'string' ||
        !timingSafeEqual(hash(proofs[0].value), hash(settings.senderProof))) return { skipped: 'unverifiedSender' };
    const cc = parseAddressList(singleHeader(headers, 'Cc', false));
    if (!cc.includes(settings.mailbox)) return { skipped: 'notInCc' };
    const to = parseAddressList(singleHeader(headers, 'To', false));
    const from = parseAddressList(singleHeader(headers, 'From'));
    if (from.length !== 1) throw Error('A verified Gmail message must have exactly one sender.');
    const messageId = singleHeader(headers, 'Message-ID');
    const date = singleHeader(headers, 'Date').replace(/\s*\([^)]*\)\s*$/, '');
    if (messageId.length > 998 || !/^[\x21-\x7e]+$/.test(messageId) ||
        !/(?:[+-]\d{4}|[+-]\d\d:\d\d|GMT|UTC|UT|Z)$/i.test(date) ||
        !Number.isFinite(Date.parse(date)) || Date.parse(date) > now + 300_000) {
        throw Error('Invalid Message-ID or sent date in a verified Gmail message; progress was not advanced.');
    }
    return { metadata: { senderVerified: true, messageId, from: from[0], to, cc, sentAt: new Date(date).toISOString() } };
}

function validPageToken(value) {
    if (value === undefined || value === null) return null;
    if (typeof value !== 'string' || !value || value.length > 8192) throw Error('Gmail returned an invalid page token.');
    return value;
}

export async function syncGoogleMailbox(settings) {
    await mkdir(settings.stateDirectory, { recursive: true, mode: 0o700 });
    const paths = mailboxStatePaths(settings);
    let lock;
    try { lock = await open(paths.lock, 'wx', 0o600); }
    catch (error) {
        if (error.code === 'EEXIST') throw Error('This mailbox connector is already running or has a stale lock. See the setup guide.');
        throw Error('Cannot create mailbox connector lock file. Check state directory permissions.');
    }
    try {
        await lock.writeFile(String(process.pid));
        let credentials;
        try { credentials = JSON.parse(await readFile(paths.credentials, 'utf8')); }
        catch { throw Error('Google authorization is missing or unreadable. Run npm run email-tracking:authorize.'); }
        if (credentials.mailbox !== settings.mailbox || credentials.clientId !== settings.clientId ||
            typeof credentials.refreshToken !== 'string' || !credentials.refreshToken || !Array.isArray(credentials.scopes) || !credentials.scopes.includes(GMAIL_SCOPE)) {
            throw Error('Google authorization does not match this mailbox/client or lacks metadata access. Authorize again.');
        }
        const token = await requestJson(GOOGLE_TOKEN_URL, { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
            body: new URLSearchParams({ client_id: settings.clientId, client_secret: settings.clientSecret,
                refresh_token: credentials.refreshToken, grant_type: 'refresh_token' }).toString() }, 'Google authorization');
        if (typeof token.access_token !== 'string' || !token.access_token) throw Error('Google returned no access token.');
        const profile = await confirmGmailAccount(token.access_token, settings);
        const headers = { Authorization: `Bearer ${token.access_token}` };
        let state;
        try { state = JSON.parse(await readFile(paths.state, 'utf8')); }
        catch (error) { if (error.code !== 'ENOENT') throw Error('Cannot read Gmail progress. Inspect the state file before retrying.'); }
        if (!state) {
            // Capture the watermark BEFORE listing so mail arriving during the initial scan is recovered by history.
            state = { mode: 'full', historyId: profile.historyId, pageToken: null };
            await writePrivateJson(paths.state, state);
        }
        if (!['full', 'history'].includes(state.mode) || typeof state.historyId !== 'string' || !/^\d+$/.test(state.historyId)) throw Error('Invalid saved Gmail progress.');
        validPageToken(state.pageToken);
        const result = { processed: 0, skipped: {}, fullResyncs: 0, more: true };
        for (let pageNumber = 0; pageNumber < 100; pageNumber++) {
            const url = new URL(`${GMAIL_ROOT}/${state.mode === 'full' ? 'messages' : 'history'}`);
            url.searchParams.set('maxResults', '100');
            if (state.mode === 'full') {
                url.searchParams.append('labelIds', 'INBOX');
                url.searchParams.set('fields', 'messages(id),nextPageToken');
            } else {
                url.searchParams.set('startHistoryId', state.historyId);
                url.searchParams.append('historyTypes', 'messageAdded');
                url.searchParams.set('labelId', 'INBOX');
                url.searchParams.set('fields', 'history(messagesAdded(message(id))),nextPageToken,historyId');
            }
            if (state.pageToken) url.searchParams.set('pageToken', state.pageToken);
            const page = await requestJson(url.href, { headers }, 'Gmail synchronization', state.mode === 'history');
            if (!page) {
                // Expired history is recovered by replaying the Inbox; original Message-IDs deduplicate at the CRM.
                state = { mode: 'full', historyId: profile.historyId, pageToken: null };
                await writePrivateJson(paths.state, state); result.fullResyncs++; continue;
            }
            if ((state.mode === 'full' && page.messages !== undefined && !Array.isArray(page.messages)) ||
                (state.mode === 'history' && page.history !== undefined && !Array.isArray(page.history))) throw Error('Gmail returned an invalid message page.');
            const nextPageToken = validPageToken(page.nextPageToken);
            const entries = state.mode === 'full' ? (page.messages ?? []) : (page.history ?? []).flatMap(entry => {
                if (entry.messagesAdded !== undefined && !Array.isArray(entry.messagesAdded)) throw Error('Gmail returned invalid message history.');
                return (entry.messagesAdded ?? []).map(added => added.message);
            });
            const ids = new Set();
            for (const entry of entries) {
                if (typeof entry?.id !== 'string' || !/^[a-zA-Z0-9_-]+$/.test(entry.id)) throw Error('Gmail returned an invalid message identifier.');
                ids.add(entry.id);
            }
            for (const id of ids) {
                const messageUrl = new URL(`${GMAIL_ROOT}/messages/${encodeURIComponent(id)}`);
                messageUrl.searchParams.set('format', 'metadata');
                messageUrl.searchParams.set('fields', 'id,labelIds,payload(headers)');
                for (const name of ['From', 'To', 'Cc', 'Date', 'Message-ID', VERIFIED_SENDER_HEADER]) messageUrl.searchParams.append('metadataHeaders', name);
                const message = await requestJson(messageUrl.href, { headers }, 'Gmail message', true);
                if (!message) { result.skipped.removed = (result.skipped.removed ?? 0) + 1; continue; }
                const parsed = trackedMetadata(message, settings);
                if (parsed.skipped) { result.skipped[parsed.skipped] = (result.skipped[parsed.skipped] ?? 0) + 1; continue; }
                const body = JSON.stringify(parsed.metadata);
                if (Buffer.byteLength(body) > 65536) throw Error('Verified message metadata exceeds the CRM limit. Progress was not advanced.');
                const recorded = await requestJson(settings.endpoint, { method: 'POST', headers: {
                    Authorization: `Bearer ${settings.webhookSecret}`, 'Content-Type': 'application/json',
                }, body }, 'CRM email tracking');
                if (typeof recorded.matchedContacts !== 'number' || typeof recorded.duplicate !== 'boolean') throw Error('CRM returned an unexpected tracking response.');
                result.processed++;
            }
            const finishedHistory = state.mode === 'history' && !nextPageToken;
            if (finishedHistory && (typeof page.historyId !== 'string' || !/^\d+$/.test(page.historyId))) throw Error('Gmail returned an invalid history watermark.');
            state = nextPageToken ? { ...state, pageToken: nextPageToken }
                : { mode: 'history', historyId: finishedHistory ? page.historyId : state.historyId, pageToken: null };
            // Advance only after every verified message on the page is accepted by the CRM.
            await writePrivateJson(paths.state, state);
            if (finishedHistory) { result.more = false; break; }
        }
        return result;
    } finally { await lock.close(); await unlink(paths.lock); }
}
