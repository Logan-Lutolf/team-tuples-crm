# SmartEmailing, CC tracking and Recommendations: IT handover

These features were ported from `origin/master` (`dc9cb4c`) to `edit-details2`.
They use the existing `Person`, `Organization`, `Employee.personId`, `Employee.role`
and branch-name keys. They do not introduce the obsolete `Contact`/`School` models.

## Pages and permissions

- `/email`: CC tracking address, contact filters, address copying, private saved
  segments, and SmartEmailing list/bounce/engagement filters. Administrators and
  coordinators can use it. The navigation follows the same rule.
- `/dashboard`: includes the four recommendation cards from master, with school and
  other-organization views. Available to signed-in employees. No external API needed.
  `/recommendations` redirects here to preserve existing bookmarks.
- Person details show CC tracking time and imported newsletter history to the same
  employees who can use `/email`.

Access is checked on the server using current `Employee.role` values, not roles in
an old session cookie. Scoped assignments do not grant global email-page access.
This branch has no `MARKETER` role; none was added. Segment actions always use the
logged-in employee's `personId` as owner and reapply contact filters on the server.

Copying addresses does not send email or record an interaction. Subscription and
bounce exclusions are explicit filters, not automatic suppression of copied lists.
Saved segments are fixed snapshots, so they do not acquire later subscription
changes. Send newsletters in SmartEmailing using its current subscription rules.

All imported mailing lists remain available; no list allowlist has been configured.
Subscription summaries show separate subscribed/unsubscribed list counts, followed
by each list's own status. An unsubscribe date from event history is not attached
to a particular list because the imported event metadata does not establish that link.
Blacklisting is shown separately as account-wide suppression. With All lists selected,
subscription filters mean “at least one list”; mixed contacts can match both filters.
Select a specific mailing list to restrict the subscription filter to that membership.

## Database setup

Only one field is added to an existing model: optional
`Person.lastTrackedEmailAt` (timestamp). Five supporting tables are added:

| Table | Purpose |
| --- | --- |
| `EmailSegment` | Private fixed snapshots, owned by `Employee.personId` |
| `TrackedEmail` | Original message IDs, metadata, and duplicate detection |
| `SmartEmailContact` | Imported list memberships and delivery flags |
| `SmartEmailEvent` | Imported newsletter activity |
| `SmartEmailSync` | Import progress, errors, and worker lease |

Existing person, organization, employee, role, branch and interaction structures
remain in place. No data migration, seed, rename or deletion is required.

The installed Prisma 8 release supports a live schema update. Point `.env.local`
at the intended database, stop the dev server, and review before applying:

```sh
npm run contract:emit
node --env-file-if-exists=.env.local node_modules/prisma/dist/prisma.js db update --dry-run
node --env-file-if-exists=.env.local node_modules/prisma/dist/prisma.js db update
node --env-file-if-exists=.env.local node_modules/prisma/dist/prisma.js db verify
npm run dev
```

For this feature, the preview should contain only five new tables, their indexes,
and the optional timestamp column. The legacy migration graph in this repository
does not describe every schema refactor on this branch; `db update` compares the
live schema with the emitted contract. Do not reset a populated database or use
`db sign` to conceal a mismatch. The schema snapshot and local `db` ref are generated
by Prisma and accompany this change.

The configured development database has already received this additive update.
Its existing imported people and dummy admin account were retained. IT must run
the reviewed update separately for any other deployment/database.

## Configuration

`.env.example` lists settings without real credentials. Keep `.env.local` and
production secrets outside Git. These settings are server-only; never prefix them
with `NEXT_PUBLIC_`.

| Setting | Used by | Source |
| --- | --- | --- |
| `DATABASE_URL`, `SECRET_KEY` | Existing app | Existing deployment |
| `EMAIL_TRACKING_CC_ADDRESS` | CRM | Dedicated mailbox from IT |
| `EMAIL_TRACKING_WEBHOOK_SECRET` | CRM and mailbox connector | Generate a random secret, at least 32 characters |
| `EMAIL_TRACKING_ALLOWED_SENDERS` | CRM | Optional comma-separated shared organization addresses |
| `EMAIL_TRACKING_SYNC_URL` | Gmail connector | CRM HTTPS URL ending `/api/email-tracking` |
| `GMAIL_CLIENT_ID`, `GMAIL_CLIENT_SECRET` | Gmail connector | Google Desktop OAuth client |
| `GMAIL_VERIFIED_SENDER_SECRET` | Gmail connector and Workspace rule | Separate random 32+ character marker |
| `EMAIL_TRACKING_STATE_DIRECTORY` | Gmail connector | Persistent private directory for authorization/progress |
| `SMARTEMAILING_USERNAME`, `SMARTEMAILING_API_KEY` | CRM | SmartEmailing API account |
| `SMARTEMAILING_EVENT_STREAM_ID` | CRM | A dedicated SmartEmailing event stream |
| `SMARTEMAILING_SYNC_SECRET` | CRM and scheduler | A different random secret, at least 32 characters |
| `SMARTEMAILING_SYNC_URL` | Scheduler | Deployed HTTPS URL ending `/api/smartemailing/sync` |

For example, generate each integration secret independently with `openssl rand -hex 32`.
Restart/redeploy after setting environment variables.

The pages and contact selection work before external integrations are configured.
The CC address falls back to `pb-tracker@postbellum.cz` as a **suggestion only**;
Tereza must confirm/provision the actual mailbox. Copying stays disabled until
an address and webhook secret are explicitly configured. Imports have no newsletter
data until a successful sync. An unconfigured endpoint returns HTTP 503; an
incorrect bearer token returns HTTP 401.

The **View all emails** button below the CC address opens `/email/tracked`, a
paginated list of all `TrackedEmail` records available to administrators/coordinators.
It shows sender, recipients, original sent time, CRM-recorded time and matched-contact
count, with the original Message-ID available under each sender. It includes messages
from previous tracking mailboxes after a switch. It does not show email bodies,
attachments, manually entered/spreadsheet-imported interactions, or SmartEmailing events.

## Connect the CC mailbox

The CRM receives metadata at its existing tracking endpoint. The Google Workspace
connector (`scripts/sync-cc-mailbox.mjs`) reads a dedicated Gmail Inbox using OAuth
and posts verified metadata to the CRM. It does not use a mailbox password or
require domain-wide access to staff mailboxes. The prior Microsoft connector and
Exchange script have been removed; `M365_*` settings are no longer used.

For each received message, verify its original sender and send metadata to:

```http
POST https://your-crm-domain/api/email-tracking
Authorization: Bearer <EMAIL_TRACKING_WEBHOOK_SECRET>
Content-Type: application/json
```

```json
{
  "senderVerified": true,
  "messageId": "<original-message-id@example.org>",
  "from": "employee@example.org",
  "to": ["contact@example.org"],
  "cc": ["crm-tracking@example.org"],
  "sentAt": "2026-11-19T10:00:00+01:00"
}
```

`senderVerified` is an assertion from the trusted connector, not permission to
accept arbitrary `From` headers. The mail administrator must establish the
original authenticated sender using their mail system's trusted metadata and
security controls before setting it. Only staff with an `Employee` record or
explicit `EMAIL_TRACKING_ALLOWED_SENDERS` may submit tracked messages.

Use the original message ID and sent timestamp, not forwarding/retry metadata.
The mailbox must actually appear in CC. The body is limited to 64 KB; To and CC
each allow at most 500 valid addresses. Email bodies and attachments are not sent.
The connector must use HTTPS, keep its bearer secret private, and retry temporary
failures with the same message ID and metadata. An identical retry returns
`duplicate: true`; changed metadata for an existing ID returns HTTP 409.

Recipients matching existing `Person.email` values receive `Interaction` rows
with `mode = EMAIL`. The sender and tracking mailbox are excluded. No new people
are created automatically. The original timestamp updates `lastTrackedEmailAt`;
the existing `lastContactedDate` uses the Prague calendar date and
`lastContactedById` uses `Employee.personId`. Older notifications cannot move newer
dates backwards. Allowed shared senders have no employee attribution.

### Google Workspace setup for Tereza

1. Create or designate a **real Gmail user mailbox**, ideally
   `pb-tracker@postbellum.cz` if available. Use its primary Google account address,
   not an alias, forwarding-only address, or Google Group. Keep tracked messages
   in the Inbox until collected. A personal Gmail account cannot supply the
   Workspace administrator verification rules required by this implementation.
2. In a Google Cloud project owned by Post Bellum, enable the Gmail API and create
   an OAuth client of type **Desktop app**. Configure an Internal audience for the
   Workspace organization, with IT approval of the client and its one scope:
   `https://www.googleapis.com/auth/gmail.metadata`. This scope reads headers/labels,
   not bodies or attachments. Domain-wide delegation, service-account keys, mail
   send/write/delete access and staff mailbox passwords are not needed. See the
   [Gmail scopes](https://developers.google.com/workspace/gmail/api/auth/scopes) and
   [Desktop authorization flow](https://developers.google.com/identity/protocols/oauth2/native-app).
   An externally configured OAuth app in Testing can have short-lived test grants;
   IT should choose the appropriate internal production setup rather than assuming
   test credentials are permanent.
3. Set these on the connector host, using the actual mailbox Tereza confirms:

```dotenv
EMAIL_TRACKING_CC_ADDRESS="pb-tracker@postbellum.cz"
EMAIL_TRACKING_WEBHOOK_SECRET="<random-32-or-more-character-secret>"
EMAIL_TRACKING_SYNC_URL="http://localhost:3000/api/email-tracking"
GMAIL_CLIENT_ID="<desktop-client-id>.apps.googleusercontent.com"
GMAIL_CLIENT_SECRET="<desktop-client-secret>"
GMAIL_VERIFIED_SENDER_SECRET="<different-random-32-or-more-character-secret>"
EMAIL_TRACKING_STATE_DIRECTORY=".local/cc-tracking"
```

Generate each integration secret separately with `openssl rand -hex 32`. Only
`EMAIL_TRACKING_CC_ADDRESS` and `EMAIL_TRACKING_WEBHOOK_SECRET` are needed by the
CRM server; the connector host also needs the Google settings. Use the deployed
HTTPS URL in production. Never put these values in `NEXT_PUBLIC_*` or Git.
The real mailbox is not automatically created by setting environment variables.

### Verify staff senders in Google Workspace

The connector accepts exactly one `X-CRM-Verified-Sender` header equal to
`GMAIL_VERIFIED_SENDER_SECRET`. A sender-provided header or a matching From address
alone is not sufficient. Before enabling collection, Tereza must establish the
following tenant-side rules, scoped to the tracking mailbox, then test them:

- **Reject forged markers:** for external/inbound mail to the tracking mailbox,
  use a Content compliance full-header match for
  `(?i)^X-CRM-Verified-Sender\s*:` and reject or quarantine matching messages.
  This applies regardless of the header's value, so copying a legitimate marker
  does not allow an external sender to forge a tracked message.
- **Stamp approved authenticated mail:** for internal inbound/receiving mail to
  this mailbox, require Google's **Message authentication → Message is authenticated**
  metadata condition and a From domain restricted to the approved staff domain(s).
  Use Modify message → Add custom headers to add `X-CRM-Verified-Sender` with the
  secret value. Scope the envelope recipient to the actual tracking mailbox. Do
  not add this marker to unauthenticated mail or merely because From looks internal.
- Google evaluates its own authentication/routing conditions. Do not replace them
  with a regex searching sender-supplied `Authentication-Results` text. Preserve
  anti-spoofing controls and test any authorized relays or alternate staff domains.

Google documents [routing/header modifications](https://knowledge.workspace.google.com/admin/gmail/advanced/add-gmail-routing-settings)
and [compliance authentication/header conditions](https://knowledge.workspace.google.com/admin/gmail/advanced/set-up-rules-for-advanced-email-content-filtering).
Admin labels differ by console version; these are rule requirements for Tereza to
configure and validate, not an automated tenant change. If the required verified
routing cannot be established, leave the connector disabled and agree another
trusted verification mechanism. Never bypass verification to make a test pass.

Duplicate, missing and incorrect markers are skipped and counted. Existing staff
must also have an `Employee` record or appear in `EMAIL_TRACKING_ALLOWED_SENDERS`;
the CRM still enforces its original sender authorization. The mailbox itself does
not have to be an employee. Use real sender/contact addresses for testing, not
`admin@example.test`. Forwarding and user-added proof headers are not substitutes
for these rules. Older unstamped mail cannot be retrospectively verified.

### One-time mailbox authorization

Run these in a local terminal with a browser on the **same computer**:

```sh
npm run email-tracking:check
npm run email-tracking:authorize
```

The second command prints a Google consent URL. Sign in as the actual tracking
mailbox, approve the metadata scope, and return to the terminal. The command uses
a temporary loopback-only callback, random OAuth state and PKCE; it checks Gmail's
profile to reject a different account. It saves the refresh token privately under
`EMAIL_TRACKING_STATE_DIRECTORY` (0600), without printing it. The callback is not
a public CRM route. No mailbox password is stored.

For a remote scheduler, authorize locally and transfer the resulting OAuth file
securely to the same private state directory on that host. Keep its filename and
client/mailbox settings consistent. Do not run the local callback from a remote
terminal while opening its URL on another machine without an IT-managed tunnel.
No Google account has been authorized by the code-only setup. Invalid/revoked grants
require running the authorization command again.

### Test and schedule

```sh
npm run email-tracking:sync
```

Send a real staff email to an existing CRM contact and CC the mailbox. After sync,
confirm one interaction and one entry under Emailing → View all emails. Repeat the
sync: there should be no duplicate. Also test an external forged From/marker,
unapproved sender and a second Google account. The external marker rule must prevent
forged headers from reaching the mailbox as trusted messages.

The runner only requests Gmail `format=metadata` and the headers From, To, Cc,
Date, Message-ID and the verification marker. No subject, snippet, body or attachment
is fetched or posted. Common display names and quoted recipient lists are parsed;
unsupported group-address syntax or malformed verified messages stop the page for
review instead of guessing identities. Original sent dates must include a timezone;
future dates and invalid Message-IDs are rejected.

The first run scans Inbox messages and captures a history watermark **before** the
scan. It then uses [Gmail history](https://developers.google.com/workspace/gmail/api/guides/sync)
to catch mail arriving during that scan and later changes. Each page checkpoints only
after all verified messages have reached the CRM. An expired history ID causes a safe
Inbox replay; the CRM's original Message-ID deduplication prevents duplicate records.
Drafts, removed/archived messages, and mail with no valid marker or no matching CC
address are skipped and counted. Retain messages in Inbox until processed.

Schedule `npm run email-tracking:sync` every minute or at the agreed interval. It
exits nonzero on authorization, rate-limit, network or CRM failures and after 100
pages if a backlog remains; fix/retry with progress retained. Monitor skipped counts,
especially `unverifiedSender`, which may mean that Workspace rules are missing.

Use persistent private storage (not an ephemeral serverless filesystem), one worker
and one shared state directory per mailbox/destination. Files contain refresh tokens
or provider progress and must not be served publicly. Tokens/headers/provider bodies
are not logged. Local locks prevent overlapping runs sharing that directory. If a
job crashes, confirm it has stopped before removing its stale `.lock` file. Do not
remove locks merely because an import takes a long time.

### Switching tracking mailboxes

Pause the scheduler, have Tereza provision and approve the new mailbox/routing rules,
change `EMAIL_TRACKING_CC_ADDRESS` on both CRM and connector, restart/redeploy the CRM,
and authorize the new Google mailbox with `npm run email-tracking:authorize`. If the
Google client changes, update the two `GMAIL_CLIENT_*` values too. Test, then resume.
The connector automatically uses mailbox/client-specific authorization and progress;
old tracking history and state are retained. The CRM endpoint, webhook secret and
database do not need to change. Drain the old mailbox before cutover if its pending
messages need to be recorded. Changing the displayed address alone does not grant
access to another Google account.

## Configure SmartEmailing imports

Set the four SmartEmailing server settings and arrange a stream containing the
required email activity types: delivered, opened, clicked, unsubscribed, bounced,
and spam complaints. Confirm historical coverage with the account administrator;
the CRM can only import events available in that stream. Use a dedicated stream:
acknowledgment advances its queue and should not compete with another consumer.

The API client uses Basic authentication against SmartEmailing's fixed HTTPS API
origin. It reads lists, contacts and events. The only provider write acknowledges
events already committed to the database. It does not send newsletters, upload
contacts, subscribe people, or change list memberships.

Configure your hosting scheduler to run:

```sh
npm run smartemailing:sync
```

The runner needs `SMARTEMAILING_SYNC_URL` and `SMARTEMAILING_SYNC_SECRET`. If hosted
separately, give the same secret to the CRM server. The runner calls the CRM's
authenticated POST endpoint until the backlog is drained (at most 100 requests).
Run daily initially, or more frequently if faster event updates are required.
Contact memberships refresh once per UTC day; event batches are checked each run.

The endpoint declares a five-minute maximum runtime; each run stops collecting
new pages after roughly 210 seconds. Hosting must allow this duration, and a
large initial import may need multiple requests/runs. The runner exits nonzero
for busy jobs, HTTP errors and incomplete backlogs: monitor scheduler failures
and retry later. The database stores last sync timestamps/error; person history
shows failed/catching-up status while keeping previously imported data.

Pages commit before events are acknowledged. IDs prevent duplicate events on
replay, stored contact offsets resume downloads, and a ten-minute renewable
database lease prevents overlapping workers. Changing a configured stream ID is
refused until IT reviews the saved integration state; do not clear it blindly.

Email matching is case-insensitive and trims whitespace. Changing a person's
email changes which imported newsletter history appears. Newsletter activity
does not create staff interactions or overwrite manual last-contact information.
An unreported open/click is not evidence that a message was unread. Historical
events and saved snapshots currently have no automatic deletion policy; agree
retention and erasure rules with Post Bellum before production rollout.

## Recommendations

The SQL query and thresholds are in `app/dashboard/recommendation-data.ts`:

- Recent contact/participation: 30 days; reconnect after 90 days without contact.
- Up to five results per card and three suggested contacts per organization.
- Schools include primary/secondary schools and organizations with unknown type.
  The other view contains theatre/cultural organizations.
- Membership comes from `Person.orgId`, current `PersonEmployment`, and linked
  participations. Cancelled, future and undated participations do not count as
  evidence of recent activity. Record creation dates are not outreach.
- Suggestions favor teachers, principals and school coordinators, and exclude
  students from organization contact suggestions. Newsletter opens/deliveries
  alone are not personal outreach.

Imported records with unknown activity dates legitimately produce empty cards.
The view selector replaces master's hard-coded account-specific organization view.

## Checks

```sh
npm run test:email
MIGRATION_TEST_PORT=<disposable-local-postgres-port> npm run test:email:integration
```

Integration tests create/drop a uniquely named database on localhost; do not use
the production server. They exercise authentication, private snapshots, CC
deduplication/validation, replay-safe imports, and recommendation queries. Provider
responses are mocked; tests do not send mail or call a real SmartEmailing account.
Parser tests and existing project-wide TypeScript issues are separate from these features.
