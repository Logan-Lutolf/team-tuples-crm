import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, readFile, writeFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { googleTrackingSettings, mailboxStatePaths, trackedMetadata, parseAddressList, syncGoogleMailbox,
    GMAIL_SCOPE, VERIFIED_SENDER_HEADER } from '../../lib/google-workspace-cc-connector.mjs';

const env = {
    EMAIL_TRACKING_CC_ADDRESS: 'tracking@test.example', EMAIL_TRACKING_WEBHOOK_SECRET: 'webhook-test-secret-'.repeat(3),
    EMAIL_TRACKING_SYNC_URL: 'http://localhost:3000/api/email-tracking',
    GMAIL_CLIENT_ID: 'test-client.apps.googleusercontent.com', GMAIL_CLIENT_SECRET: 'test-client-secret',
    GMAIL_VERIFIED_SENDER_SECRET: 'routing-test-secret-'.repeat(3),
};
function message(settings) {
    return { id: 'message1', labelIds: ['INBOX'], payload: { headers: [
        { name: 'From', value: 'Employee Name <Employee@example.test>' },
        { name: 'To', value: '"Doe, Jane" <person@example.test>, another@example.test' },
        { name: 'Cc', value: `Tracking <${settings.mailbox}>` },
        { name: 'Date', value: 'Sat, 10 Jan 2026 10:00:00 +0000' },
        { name: 'Message-ID', value: '<original-message@example.test>' },
        { name: VERIFIED_SENDER_HEADER, value: settings.senderProof },
    ] } };
}
async function prepare(directory, overrides = {}) {
    const settings = googleTrackingSettings({ ...env, EMAIL_TRACKING_STATE_DIRECTORY: directory, ...overrides });
    await writeFile(mailboxStatePaths(settings).credentials, JSON.stringify({ mailbox: settings.mailbox, clientId: settings.clientId,
        refreshToken: 'test-refresh-token', scopes: [GMAIL_SCOPE] }));
    return settings;
}

test('Google configuration isolates mailbox/CRM state, without Microsoft tenant IDs', () => {
    const first = googleTrackingSettings(env);
    const second = googleTrackingSettings({ ...env, EMAIL_TRACKING_CC_ADDRESS: ' PB-Tracker@Postbellum.cz ' });
    assert.equal(second.mailbox, 'pb-tracker@postbellum.cz');
    assert.notEqual(mailboxStatePaths(first).state, mailboxStatePaths(second).state);
    assert.notEqual(mailboxStatePaths(first).credentials, mailboxStatePaths(second).credentials);
    const destination = { ...first, endpoint: 'https://crm.example/api/email-tracking' };
    assert.notEqual(mailboxStatePaths(first).state, mailboxStatePaths(destination).state);
    assert.equal(mailboxStatePaths(first).credentials, mailboxStatePaths(destination).credentials);
    assert.throws(() => googleTrackingSettings({ ...env, EMAIL_TRACKING_SYNC_URL: 'http://remote.example/api/email-tracking' }));
    assert.throws(() => googleTrackingSettings({ ...env, GMAIL_VERIFIED_SENDER_SECRET: env.EMAIL_TRACKING_WEBHOOK_SECRET }));
    assert.throws(() => googleTrackingSettings({ ...env, GMAIL_CLIENT_ID: 'not-a-google-client' }));
    assert.throws(() => googleTrackingSettings({ ...env, EMAIL_TRACKING_CC_ADDRESS: 'pb-tracker@YOUR-TENANT.onmicrosoft.com' }));
});

test('mailbox-list parsing supports quoted names, folding and comments without guessing malformed addresses', () => {
    assert.deepEqual(parseAddressList('"Doe, Jane" <Jane@example.test>, Other (school, office) <other@example.test>'), ['jane@example.test', 'other@example.test']);
    assert.deepEqual(parseAddressList(''), []);
    for (const value of ['"Unclosed <person@example.test>', 'group: person@example.test;', 'person@example.test,', 'invalid', 'person@example.test\r\nBcc: bad@example.test']) {
        assert.throws(() => parseAddressList(value));
    }
});

test('Gmail metadata requires exactly one trusted proof, the correct CC address, valid dates and IDs', () => {
    const settings = googleTrackingSettings(env), email = message(settings);
    const metadata = trackedMetadata(email, settings).metadata;
    assert.equal(metadata.messageId, '<original-message@example.test>');
    assert.equal(metadata.from, 'employee@example.test');
    assert.deepEqual(metadata.to, ['person@example.test', 'another@example.test']);
    assert.equal(metadata.sentAt, '2026-01-10T10:00:00.000Z');
    const withHeaders = headers => ({ ...email, payload: { headers } });
    assert.equal(trackedMetadata(withHeaders(email.payload.headers.slice(0, -1)), settings).skipped, 'unverifiedSender');
    assert.equal(trackedMetadata(withHeaders([...email.payload.headers, email.payload.headers.at(-1)]), settings).skipped, 'unverifiedSender');
    const changed = (name, value) => withHeaders(email.payload.headers.map(h => h.name === name ? { ...h, value } : h));
    assert.equal(trackedMetadata(changed(VERIFIED_SENDER_HEADER, 'forged'), settings).skipped, 'unverifiedSender');
    assert.equal(trackedMetadata(changed('Cc', 'old@example.test'), settings).skipped, 'notInCc');
    assert.equal(trackedMetadata({ ...email, labelIds: ['DRAFT', 'INBOX'] }, settings).skipped, 'draft');
    assert.equal(trackedMetadata({ ...email, labelIds: ['SENT'] }, settings).skipped, 'notInInbox');
    assert.throws(() => trackedMetadata(changed('Date', 'Tue, 10 Jan 2099 10:00:00 +0000'), settings));
    assert.throws(() => trackedMetadata(changed('Message-ID', 'bad\r\nmessage'), settings));
    assert.throws(() => trackedMetadata(changed('From', 'a@example.test,b@example.test'), settings));
    assert.equal(Object.hasOwn(metadata, 'body'), false);
});

test('initial scan is replay-safe; arrival during a scan is recovered from the pre-scan history watermark', async () => {
    const directory = await mkdtemp(join(tmpdir(), 'crm-gmail-'));
    const settings = await prepare(directory);
    const original = globalThis.fetch;
    let failCrm = true, posts = [], historyStarts = [], metadataCalls = 0;
    globalThis.fetch = async (url, options) => {
        const parsed = new URL(url);
        if (parsed.hostname === 'oauth2.googleapis.com') {
            assert.equal(new URLSearchParams(options.body).get('grant_type'), 'refresh_token');
            return Response.json({ access_token: 'test-access-token' });
        }
        if (parsed.hostname === 'gmail.googleapis.com') {
            assert.equal(options.headers.Authorization, 'Bearer test-access-token');
            if (parsed.pathname.endsWith('/profile')) return Response.json({ emailAddress: settings.mailbox, historyId: '100' });
            if (parsed.pathname.endsWith('/messages')) {
                assert.equal(parsed.searchParams.get('labelIds'), 'INBOX');
                assert.equal(parsed.searchParams.has('q'), false);
                return Response.json({ messages: [{ id: 'message1' }] });
            }
            if (parsed.pathname.endsWith('/history')) {
                historyStarts.push(parsed.searchParams.get('startHistoryId'));
                return Response.json({ history: [{ messagesAdded: [{ message: { id: 'arrivedDuringScan' } }] }], historyId: '102' });
            }
            assert.equal(parsed.searchParams.get('format'), 'metadata');
            assert.ok(!parsed.searchParams.get('fields').includes('snippet'));
            assert.deepEqual(parsed.searchParams.getAll('metadataHeaders'), ['From', 'To', 'Cc', 'Date', 'Message-ID', VERIFIED_SENDER_HEADER]);
            metadataCalls++;
            return Response.json(message(settings));
        }
        assert.equal(String(url), settings.endpoint);
        posts.push(JSON.parse(options.body));
        if (failCrm) return new Response('private contact data must not be logged', { status: 503 });
        return Response.json({ matchedContacts: 1, duplicate: posts.length > 1 });
    };
    try {
        await assert.rejects(syncGoogleMailbox(settings), /CRM email tracking returned HTTP 503/);
        assert.deepEqual(JSON.parse(await readFile(mailboxStatePaths(settings).state)), { mode: 'full', historyId: '100', pageToken: null });
        failCrm = false;
        assert.equal((await syncGoogleMailbox(settings)).processed, 2);
        assert.equal(posts[0].messageId, posts[1].messageId);
        assert.deepEqual(historyStarts, ['100']);
        assert.equal(JSON.parse(await readFile(mailboxStatePaths(settings).state)).historyId, '102');
        assert.ok(metadataCalls >= 3);
    } finally { globalThis.fetch = original; await rm(directory, { recursive: true, force: true }); }
});

test('paginated Gmail history retains its starting watermark until the final page succeeds', async () => {
    const directory = await mkdtemp(join(tmpdir(), 'crm-gmail-'));
    const settings = await prepare(directory), paths = mailboxStatePaths(settings);
    await writeFile(paths.state, JSON.stringify({ mode: 'history', historyId: '100', pageToken: null }));
    const original = globalThis.fetch;
    const starts = [];
    let failSecond = true;
    globalThis.fetch = async url => {
        const parsed = new URL(url);
        if (parsed.hostname === 'oauth2.googleapis.com') return Response.json({ access_token: 'test-token' });
        assert.equal(parsed.hostname, 'gmail.googleapis.com');
        if (parsed.pathname.endsWith('/profile')) return Response.json({ emailAddress: settings.mailbox, historyId: '200' });
        starts.push(parsed.searchParams.get('startHistoryId'));
        if (parsed.searchParams.get('pageToken') === 'second-page') {
            if (failSecond) return new Response('', { status: 429 });
            return Response.json({ historyId: '202' });
        }
        return Response.json({ nextPageToken: 'second-page', historyId: '201' });
    };
    try {
        await assert.rejects(syncGoogleMailbox(settings), /HTTP 429/);
        assert.deepEqual(JSON.parse(await readFile(paths.state)), { mode: 'history', historyId: '100', pageToken: 'second-page' });
        failSecond = false;
        await syncGoogleMailbox(settings);
        assert.deepEqual(starts, ['100', '100', '100']);
        assert.equal(JSON.parse(await readFile(paths.state)).historyId, '202');
    } finally { globalThis.fetch = original; await rm(directory, { recursive: true, force: true }); }
});

test('expired history replays the Inbox; forged proofs are skipped; wrong authorized accounts and locks fail closed', async () => {
    const directory = await mkdtemp(join(tmpdir(), 'crm-gmail-'));
    const settings = await prepare(directory), paths = mailboxStatePaths(settings);
    await writeFile(paths.state, JSON.stringify({ mode: 'history', historyId: '1', pageToken: null }));
    const original = globalThis.fetch;
    let wrongAccount = false, crmCalls = 0;
    globalThis.fetch = async url => {
        const parsed = new URL(url);
        if (parsed.hostname === 'oauth2.googleapis.com') return Response.json({ access_token: 'test-token' });
        assert.equal(parsed.hostname, 'gmail.googleapis.com');
        if (parsed.pathname.endsWith('/profile')) return Response.json({ emailAddress: wrongAccount ? 'wrong@example.test' : settings.mailbox, historyId: '200' });
        if (parsed.pathname.endsWith('/history')) return parsed.searchParams.get('startHistoryId') === '1'
            ? new Response('', { status: 404 }) : Response.json({ historyId: '201' });
        if (parsed.pathname.endsWith('/messages')) return Response.json({ messages: [{ id: 'spam' }, { id: 'deleted' }] });
        if (parsed.pathname.endsWith('/deleted')) return new Response('', { status: 404 });
        if (parsed.pathname.endsWith('/spam')) return Response.json({ ...message(settings), payload: { headers: [] } });
        crmCalls++; throw Error('Unexpected CRM call');
    };
    try {
        const result = await syncGoogleMailbox(settings);
        assert.equal(result.fullResyncs, 1); assert.equal(result.skipped.unverifiedSender, 1); assert.equal(result.skipped.removed, 1);
        assert.equal(crmCalls, 0);
        wrongAccount = true;
        await assert.rejects(syncGoogleMailbox(settings), /does not match/);
        assert.equal(JSON.parse(await readFile(paths.state)).historyId, '201');
        await writeFile(paths.lock, 'other-worker');
        await assert.rejects(syncGoogleMailbox(settings), /already running/);
    } finally { globalThis.fetch = original; await rm(directory, { recursive: true, force: true }); }
});

test('switching the authorized mailbox starts separate progress and never changes stored CRM data', async () => {
    const directory = await mkdtemp(join(tmpdir(), 'crm-gmail-'));
    const first = await prepare(directory), second = await prepare(directory, { EMAIL_TRACKING_CC_ADDRESS: 'new-tracker@example.test' });
    await writeFile(mailboxStatePaths(first).state, JSON.stringify({ mode: 'history', historyId: '900', pageToken: null }));
    const original = globalThis.fetch;
    let listCalls = 0;
    globalThis.fetch = async url => {
        const parsed = new URL(url);
        if (parsed.hostname === 'oauth2.googleapis.com') return Response.json({ access_token: 'test-token' });
        assert.equal(parsed.hostname, 'gmail.googleapis.com');
        if (parsed.pathname.endsWith('/profile')) return Response.json({ emailAddress: second.mailbox, historyId: '100' });
        if (parsed.pathname.endsWith('/messages')) { listCalls++; return Response.json({}); }
        if (parsed.pathname.endsWith('/history')) { assert.equal(parsed.searchParams.get('startHistoryId'), '100'); return Response.json({ historyId: '101' }); }
        throw Error('Unexpected request');
    };
    try {
        await syncGoogleMailbox(second);
        assert.equal(listCalls, 1);
        assert.equal(JSON.parse(await readFile(mailboxStatePaths(first).state)).historyId, '900');
        assert.equal(JSON.parse(await readFile(mailboxStatePaths(second).state)).historyId, '101');
    } finally { globalThis.fetch = original; await rm(directory, { recursive: true, force: true }); }
});
