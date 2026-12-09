import type { SmartEmailContactDetails } from '@/lib/smartemailing-data'
import { smartEmailSubscriptionSummary } from '@/lib/email-contacts'

function date(value: string | null) {
    return value ? new Intl.DateTimeFormat('en-GB', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Europe/Prague' }).format(new Date(value)) : 'Not available'
}
function details(json: string) { return JSON.parse(json) as { deviceType?: string; bounceType?: string; reason?: string } }

const labelClass = 'text-xs font-semibold uppercase tracking-wider text-primary'
const noticeClass = 'border-l-4 border-terracotta bg-card-darker px-3 py-2 text-sm'

export function SmartEmailingHistory({ data }: { data: SmartEmailContactDetails }) {
    const { status, profile, delivered, opened, clicked, bounced } = data
    return <section className="grid min-w-0 gap-5 border-t-2 border-primary pt-5 text-card-foreground" aria-labelledby="smartemailing-history">
        <h2 id="smartemailing-history" className="font-lora text-lg font-semibold text-primary">SmartEmailing newsletters</h2>
        {status.lastError && <p role="status" className={noticeClass}>The last sync failed. Previously imported data is shown.</p>}
        {status.catchingUp && <p role="status" className={noticeClass}>Contact import is still catching up.</p>}
        <dl className="grid gap-4 sm:grid-cols-2">
            <div className="grid gap-1 border border-table-border bg-background/40 p-4">
                <dt className={labelClass}>Latest SmartEmailing email delivered</dt>
                <dd>{delivered ? `${delivered.campaignName} · ${date(delivered.occurredAt)}` : 'No delivery in imported history'}</dd>
                {delivered && <dd className="text-sm text-muted-foreground">{data.latestMessageOpened ? 'Open reported' : 'No open reported'} · {data.latestMessageClicked ? 'Click reported' : 'No click reported'}</dd>}
            </div>
            <div className="grid gap-1 border border-table-border bg-background/40 p-4">
                <dt className={labelClass}>Latest open / click reported</dt>
                <dd>Open: {date(opened?.occurredAt ?? null)}<br />Click: {date(clicked?.occurredAt ?? null)}</dd>
            </div>
            <div className="grid gap-1 border border-table-border bg-background/40 p-4">
                <dt className={labelClass}>Mailing-list subscriptions</dt>
                <dd>{smartEmailSubscriptionSummary(profile)}</dd>
                {profile?.blacklisted && <dd className="text-sm text-destructive">Blacklisted in SmartEmailing (account-wide suppression).</dd>}
            </div>
            <div className="grid gap-1 border border-table-border bg-background/40 p-4">
                <dt className={labelClass}>Address delivery problems</dt>
                <dd className={profile?.hardBounced ? 'text-destructive' : undefined}>{profile?.hardBounced ? 'Permanent bounce reported — review this address.' : profile?.softBounces ? `${profile.softBounces} consecutive temporary bounces reported` : 'No current bounce flag reported'}</dd>
                {bounced && <dd className="text-sm text-muted-foreground">Latest bounce: {date(bounced.occurredAt)} · {details(bounced.detailsJson).bounceType} · {details(bounced.detailsJson).reason?.replaceAll('_', ' ')}</dd>}
            </div>
        </dl>
        <div className="grid gap-2">
            <h3 className={labelClass}>Subscription status by mailing list</h3>
            {profile?.lists.length
                ? <ul className="grid gap-1">{profile.lists.map(list => <li key={list.id} className="flex flex-wrap items-center gap-2">
                    <span>{list.name}</span>
                    <span className={list.status === 'confirmed' ? 'bg-sage px-2 py-0.5 text-xs text-primary' : 'bg-card-darker px-2 py-0.5 text-xs text-muted-foreground'}>
                        {list.status === 'confirmed' ? 'Subscribed' : 'Unsubscribed'}
                    </span>
                </li>)}</ul>
                : <p className="text-muted-foreground">No current list memberships imported.</p>}
        </div>
        <details className="group border border-table-border">
            <summary className="cursor-pointer bg-card-darker px-4 py-3 text-xs font-semibold uppercase tracking-wider text-primary hover:bg-row-hover">Recent SmartEmailing activity</summary>
            <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                    <thead>
                        <tr className="border-b-2 border-primary bg-card-darker">
                            <th className={`p-3 ${labelClass}`}>Date (Prague)</th>
                            <th className={`p-3 ${labelClass}`}>Newsletter / email</th>
                            <th className={`p-3 ${labelClass}`}>Activity</th>
                        </tr>
                    </thead>
                    <tbody>{data.history.map(event => <tr className="border-t border-table-border hover:bg-row-hover" key={event.id}>
                        <td className="p-3 align-top">{date(event.occurredAt)}</td>
                        <td className="p-3 align-top">{event.campaignName}{event.subject && event.subject !== event.campaignName && <div className="text-muted-foreground">{event.subject}</div>}<span className="block text-muted-foreground">{event.campaignType.replaceAll('_', ' ')}</span></td>
                        <td className="p-3 align-top">{event.type.replace('email.', '').replaceAll('_', ' ')}{details(event.detailsJson).deviceType && ` (${details(event.detailsJson).deviceType})`}{event.type === 'email.bounced' && ` · ${details(event.detailsJson).bounceType} · ${details(event.detailsJson).reason}`}</td>
                    </tr>)}</tbody>
                </table>
                {!data.history.length && <p className="p-4 text-muted-foreground">No imported activity for this email address.</p>}
            </div>
            {data.history.length === 50 && <p className="p-3 text-sm text-muted-foreground">Showing the latest 50 events.</p>}
        </details>
    </section>
}