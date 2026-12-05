import { notFound, redirect } from 'next/navigation'
import { db } from '@/prisma/db'
import { currentEmployee } from '@/lib/current-employee'
import { loadEmailContacts } from '@/lib/email-contacts-server'
import { emailTrackingSettings } from '@/lib/email-tracking'
import { canUseEmailContacts } from '@/lib/email-contacts'
import { loadSmartEmailStatus } from '@/lib/smartemailing-data'
import { EmailContacts } from '@/components/email/email-contacts'

const syncDateFormatter = new Intl.DateTimeFormat('en-GB', {
    dateStyle: 'medium',
    timeStyle: 'short',
    timeZone: 'Europe/Prague',
})

function syncDate(value: string | null) {
    return value
        ? <time dateTime={value}>{syncDateFormatter.format(new Date(value))}</time>
        : 'No successful sync recorded'
}

export default async function EmailPage() {
    const employee = await currentEmployee()
    if (!employee) redirect('/login')
    if (!canUseEmailContacts(employee.roles)) notFound()
    const [contacts, segments, sync] = await Promise.all([
        loadEmailContacts(),
        db.orm.public.EmailSegment.where({ createdById: employee.id }).select('id', 'name', 'contactCount', 'createdAt').orderBy(s => s.id.desc()).all().toArray(),
        loadSmartEmailStatus(),
    ])
    const tracking = emailTrackingSettings()
    return <article className="m-6 grid min-w-0 gap-6 lg:m-10">
        <h1 className="text-2xl font-semibold">SmartEmailing / CC tracking</h1>
        <section className="grid gap-3 rounded-lg border p-4" aria-labelledby="smartemailing-sync">
            <h2 id="smartemailing-sync" className="font-semibold">SmartEmailing sync</h2>
            {!sync.configured && <p className="text-sm">SmartEmailing sync is not configured.</p>}
            {sync.lastError && <p className="text-sm">The last sync failed. Previously imported data may be out of date.</p>}
            {sync.configured && sync.catchingUp && <p className="text-sm">The import is still catching up. SmartEmailing filter results may be incomplete.</p>}
            {sync.configured && !sync.lastError && !sync.catchingUp && !sync.contactsSyncedAt && !sync.eventsSyncedAt
                && <p className="text-sm">Waiting for the first import.</p>}
            <dl className="grid gap-3 text-sm sm:grid-cols-2">
                <div>
                    <dt className="font-medium">Last successful contact sync (Prague)</dt>
                    <dd>{syncDate(sync.contactsSyncedAt)}</dd>
                </div>
                <div>
                    <dt className="font-medium">Last successful event sync (Prague)</dt>
                    <dd>{syncDate(sync.eventsSyncedAt)}</dd>
                </div>
            </dl>
        </section>
        <EmailContacts contacts={contacts} segments={segments} trackingAddress={tracking.mailbox} trackingConfigured={tracking.configured} />
    </article>
}
