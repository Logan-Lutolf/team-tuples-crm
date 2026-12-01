import { googleTrackingSettings, mailboxStatePaths, syncGoogleMailbox } from '../lib/google-workspace-cc-connector.mjs';

try {
    const settings = googleTrackingSettings();
    if (process.argv.includes('--check')) {
        console.log(JSON.stringify({ mailbox: settings.mailbox, crmEndpoint: settings.endpoint,
            progressFile: mailboxStatePaths(settings).state, authorizationFile: mailboxStatePaths(settings).credentials,
            note: 'Configuration syntax checked; Google authorization, administrator rules and delivery have not been tested.' }));
    } else {
        const result = await syncGoogleMailbox(settings);
        console.log(JSON.stringify(result));
        if (result.more) { console.error('Mailbox import still has more pages. Run the job again.'); process.exitCode = 1; }
    }
} catch (error) {
    // Never print request objects, provider responses, environment values, or credential-bearing URLs.
    console.error(error instanceof Error ? error.message : 'Mailbox tracking failed. See the IT setup guide.');
    process.exitCode = 1;
}
