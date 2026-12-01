// Exercise the real local OAuth callback with a fake Google server; no Google account is contacted.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { mkdtemp, readFile, writeFile, rm, stat } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { googleTrackingSettings, mailboxStatePaths } from '../../lib/google-workspace-cc-connector.mjs';

for (const wrongAccount of [false, true]) {
    test(`OAuth callback enforces state/PKCE and ${wrongAccount ? 'rejects another mailbox' : 'stores tokens privately'}`, { timeout: 15000 }, async () => {
        const directory = await mkdtemp(join(tmpdir(), 'crm-gmail-oauth-'));
        const config = { ...process.env, EMAIL_TRACKING_CC_ADDRESS: 'tracking@example.test',
            EMAIL_TRACKING_WEBHOOK_SECRET: 'test-webhook-secret-'.repeat(3), EMAIL_TRACKING_SYNC_URL: 'http://localhost:3000/api/email-tracking',
            GMAIL_CLIENT_ID: 'test-client.apps.googleusercontent.com', GMAIL_CLIENT_SECRET: 'private-client-secret',
            GMAIL_VERIFIED_SENDER_SECRET: 'test-routing-secret-'.repeat(3), EMAIL_TRACKING_STATE_DIRECTORY: directory,
            TEST_WRONG_ACCOUNT: String(wrongAccount), TEST_CHALLENGE_PATH: join(directory, 'challenge') };
        const stubPath = join(directory, 'fake-google.mjs');
        await writeFile(stubPath, `
            import assert from 'node:assert/strict';
            import {readFile} from 'node:fs/promises';
            import {createHash} from 'node:crypto';
            globalThis.fetch=async(url,options)=>{
                if(String(url)==='https://oauth2.googleapis.com/token'){
                    const body=new URLSearchParams(options.body);
                    assert.equal(body.get('grant_type'),'authorization_code');
                    assert.equal(body.get('code'),'test-authorization-code');
                    assert.equal(createHash('sha256').update(body.get('code_verifier')).digest('base64url'),await readFile(process.env.TEST_CHALLENGE_PATH,'utf8'));
                    assert.equal(options.redirect,'error');
                    return Response.json({access_token:'private-access-token',refresh_token:'private-refresh-token',scope:'https://www.googleapis.com/auth/gmail.metadata'});
                }
                assert.equal(String(url),'https://gmail.googleapis.com/gmail/v1/users/me/profile');
                return Response.json({emailAddress:process.env.TEST_WRONG_ACCOUNT==='true'?'wrong@example.test':process.env.EMAIL_TRACKING_CC_ADDRESS,historyId:'100'});
            };
        `);
        let output = '', errors = '', receivedUrl;
        const urlReady = new Promise(resolve => { receivedUrl = resolve; });
        const child = spawn(process.execPath, ['--import', pathToFileURL(stubPath).href, 'scripts/authorize-gmail.mjs'], { env: config });
        const exited = new Promise((resolve, reject) => { child.once('error', reject); child.once('close', resolve); });
        child.stdout.on('data', chunk => {
            output += chunk;
            const match = output.match(/https:\/\/accounts\.google\.com\/o\/oauth2\/v2\/auth\?[^\s]+/);
            if (match) receivedUrl(match[0]);
        });
        child.stderr.on('data', chunk => { errors += chunk; });
        try {
            const authorization = new URL(await Promise.race([urlReady, exited.then(() => { throw Error('Authorization helper exited before opening a callback'); })]));
            assert.equal(authorization.searchParams.get('scope'), 'https://www.googleapis.com/auth/gmail.metadata');
            assert.equal(authorization.searchParams.get('code_challenge_method'), 'S256');
            assert.equal(authorization.searchParams.get('access_type'), 'offline');
            await writeFile(config.TEST_CHALLENGE_PATH, authorization.searchParams.get('code_challenge'));
            const callback = new URL(authorization.searchParams.get('redirect_uri'));
            assert.equal(callback.hostname, '127.0.0.1');
            callback.searchParams.set('state', 'wrong-state'); callback.searchParams.set('code', 'test-authorization-code');
            assert.equal((await fetch(callback)).status, 400);
            callback.searchParams.set('state', authorization.searchParams.get('state'));
            assert.equal((await fetch(callback)).status, 200);
            assert.equal(await exited, wrongAccount ? 1 : 0);
            const tokenFile = mailboxStatePaths(googleTrackingSettings(config)).credentials;
            if (wrongAccount) {
                assert.match(errors, /does not match/);
                await assert.rejects(readFile(tokenFile), { code: 'ENOENT' });
            } else {
                const saved = JSON.parse(await readFile(tokenFile, 'utf8'));
                assert.equal(saved.mailbox, config.EMAIL_TRACKING_CC_ADDRESS);
                assert.equal(saved.refreshToken, 'private-refresh-token');
                assert.equal((await stat(tokenFile)).mode & 0o777, 0o600);
            }
            for (const secret of ['private-refresh-token', 'private-access-token', 'private-client-secret']) {
                assert.ok(!(output + errors).includes(secret));
            }
        } finally { child.kill(); await exited; await rm(directory, { recursive: true, force: true }); }
    });
}
