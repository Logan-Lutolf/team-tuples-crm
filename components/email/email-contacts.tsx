'use client'
import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { Copy, Save, Trash } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { PageActionLink } from '@/components/records/page-action-link'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { saveEmailSegment, getEmailSegment, deleteEmailSegment } from '@/app/email/actions'
import { contactEmails, lastEmailAt, emptyContactFilters, filterEmailContacts, validateContactFilters,
    validEmail, type ContactFilters, type EmailContact, type SavedSegment, type SegmentSummary } from '@/lib/email-contacts'

function timestamp(value: string | null) {
    return value ? new Intl.DateTimeFormat('en-GB', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Europe/Prague' }).format(new Date(value)) : 'Never tracked'
}

export function EmailContacts({ contacts, segments, trackingAddress, trackingConfigured }: {
    contacts: EmailContact[]; segments: SegmentSummary[]; trackingAddress: string; trackingConfigured: boolean
}) {
    const router = useRouter()
    const [filters, setFilters] = useState<ContactFilters>({ ...emptyContactFilters })
    const [segmentName, setSegmentName] = useState('')
    const [expandedSegments, setExpandedSegments] = useState<Record<number, SavedSegment>>({})
    const [page, setPage] = useState(1)
    const [busy, setBusy] = useState(false)
    const [notice, setNotice] = useState('')
    const [error, setError] = useState('')
    const [manualCopy, setManualCopy] = useState('')
    let filterError = ''
    try { validateContactFilters(filters) } catch (error) { filterError = (error as Error).message }
    const filtered = filterError ? [] : filterEmailContacts(contacts, filters)
    const rows = filtered
    const emails = contactEmails(rows)
    const invalidEmailCount = rows.filter(contact => !validEmail(contact.email)).length
    const pageCount = Math.max(1, Math.ceil(rows.length / 50))
    const currentPage = Math.min(page, pageCount)
    const visibleRows = rows.slice((currentPage - 1) * 50, currentPage * 50)
    const roles = [...new Set(contacts.map(c => c.role))].sort()
    const schools = [...new Map(contacts.filter(c => c.schoolId !== null).map(c => [c.schoolId!, c.school])).entries()].sort((a, b) => a[1].localeCompare(b[1]))
    const branches = [...new Map(contacts.filter(c => c.branchId !== null).map(c => [c.branchId!, c.branch])).entries()].sort((a, b) => a[1].localeCompare(b[1]))
    const regions = [...new Set(contacts.flatMap(c => c.region ? [c.region] : []))].sort()
    const mailingLists = [...new Map(contacts.flatMap(contact => (contact.smartEmailing?.lists ?? []).map(list => [list.id, list.name] as const))).entries()].sort((a, b) => a[1].localeCompare(b[1]))
    function changeFilter<K extends keyof ContactFilters>(key: K, value: ContactFilters[K]) {
        setFilters(current => ({ ...current, [key]: value, ...(key === 'lastEmail' && value === 'never' ? { since: '', until: '' } : {}), ...(key === 'engagement' && value === 'any' ? { engagementSince: '', engagementUntil: '' } : {}) }))
        setPage(1); setNotice(''); setError(''); setManualCopy('')
    }
    async function copy(text: string, message: string) {
        setError(''); setNotice(''); setManualCopy('')
        try { await navigator.clipboard.writeText(text); setNotice(message) }
        catch { setManualCopy(text); setNotice('Select and copy the text below.') }
    }
    async function save() {
        setBusy(true); setError(''); setNotice('')
        try { const segment = await saveEmailSegment(segmentName, filters); setSegmentName(''); setNotice(`Saved “${segment.name}” with ${segment.contactCount} contacts.`); router.refresh() }
        catch (error) { setError(error instanceof Error ? error.message : 'Could not save the segment.') }
        finally { setBusy(false) }
    }
    async function openSegment(id: number, copyOnly = false) {
        if (!copyOnly && expandedSegments[id]) {
            setExpandedSegments(current => { const next = { ...current }; delete next[id]; return next })
            return
        }
        setBusy(true); setError(''); setNotice(''); setManualCopy('')
        try {
            const segment = await getEmailSegment(id)
            if (copyOnly) {
                const addresses = contactEmails(segment.contacts)
                if (!addresses.length) { setError('This segment has no valid email addresses.'); return }
                await copy(addresses.join(', '), `Copied ${addresses.length} unique email addresses from “${segment.name}”.`)
            } else { setExpandedSegments(current => ({ ...current, [id]: segment })) }
        } catch (error) { setError(error instanceof Error ? error.message : 'Could not load the segment.') }
        finally { setBusy(false) }
    }
    async function removeSegment(segment: SegmentSummary) {
        if (!window.confirm(`Delete the saved segment “${segment.name}”? Contacts will be kept.`)) return
        setBusy(true); setError(''); setNotice('')
        try { await deleteEmailSegment(segment.id); setExpandedSegments(current => { const next = { ...current }; delete next[segment.id]; return next }); setNotice('Segment deleted.'); router.refresh() }
        catch (error) { setError(error instanceof Error ? error.message : 'Could not delete the segment.') }
        finally { setBusy(false) }
    }
// 

const selectClass = 'min-w-0 h-9 rounded-none border border-table-border bg-background px-2.5 text-foreground'
const inputClass = 'border-table-border bg-background'
const cardClass = 'bg-card text-card-foreground shadow-[6px_6px_0_0_var(--shadow)] ring-1 ring-foreground/10'
const headingClass = 'font-lora text-lg font-semibold text-primary'
const labelClass = 'text-xs font-semibold uppercase tracking-wider text-primary'
const noticeClass = 'border-l-4 border-terracotta bg-card px-4 py-3 text-sm text-card-foreground'

return <div className="grid min-w-0 gap-8 mr-2 mb-2">
    <section className={`grid gap-3 p-6 ${cardClass}`} aria-label="Email tracking mailbox">
        <h2 className={headingClass}>Track emails with CC</h2>
        <p className="text-muted-foreground">CC this address when emailing contacts so the CRM can record when they were contacted.</p>
        <div className="flex flex-wrap items-center gap-3">
            <code className="break-all bg-card-darker px-3 py-2 text-sm">{trackingAddress}</code>
            <Button variant="default" disabled={!trackingConfigured} onClick={() => copy(trackingAddress, 'Tracking address copied.')}><Copy className="size-4" />Copy CC address</Button>
        </div>
        <div><PageActionLink href="/email/tracked">View all emails</PageActionLink></div>
    </section>

    {notice && <p role="status" aria-live="polite" className={noticeClass}>{notice}</p>}
    {error && <p role="alert" className="border-l-4 border-destructive bg-card px-4 py-3 text-sm text-destructive">{error}</p>}
    {manualCopy && <label className="grid gap-2 text-sm text-white">Copy this text<textarea className="min-h-24 rounded-none border border-table-border bg-card p-3 text-card-foreground" readOnly value={manualCopy} onFocus={e => e.target.select()} /></label>}

    <div className="grid min-w-0 items-start gap-8 lg:grid-cols-[minmax(0,2fr)_minmax(18rem,1fr)]">
        <div className={`grid min-w-0 overflow-hidden ${cardClass}`}>
            <section className="grid gap-4 p-6" aria-labelledby="email-filters">
                <h2 id="email-filters" className={headingClass}>Filter contacts</h2>
                <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
                    <label className="grid gap-2 text-sm font-medium">Name<Input className={inputClass} type="search" maxLength={200} value={filters.name} onChange={e => changeFilter('name', e.target.value)} /></label>
                    <label className="grid gap-2 text-sm font-medium">Email<Input className={inputClass} type="search" maxLength={200} value={filters.email} onChange={e => changeFilter('email', e.target.value)} /></label>
                    <label className="grid gap-2 text-sm font-medium">Contact role<select className={selectClass} value={filters.role} onChange={e => changeFilter('role', e.target.value)}><option value="">All roles</option>{roles.map(role => <option key={role} value={role}>{role.replaceAll('_', ' ')}</option>)}</select></label>
                    <label className="grid gap-2 text-sm font-medium">School / organization<select className={selectClass} value={filters.school} onChange={e => changeFilter('school', e.target.value)}><option value="">All organizations</option><option value="none">No organization assigned</option>{schools.map(([id, name]) => <option key={id} value={String(id)}>{name || 'Unnamed organization'}</option>)}</select></label>
                    <label className="grid gap-2 text-sm font-medium">Branch<select className={selectClass} value={filters.branch} onChange={e => changeFilter('branch', e.target.value)}><option value="">All branches</option><option value="none">No branch assigned</option>{branches.map(([id, name]) => <option key={id} value={String(id)}>{name || 'Unnamed branch'}</option>)}</select></label>
                    <label className="grid gap-2 text-sm font-medium">Region<select className={selectClass} value={filters.region} onChange={e => changeFilter('region', e.target.value)}><option value="">All regions</option>{regions.map(region => <option key={region} value={region}>{region}</option>)}</select></label>
                    <label className="grid gap-2 text-sm font-medium">Last email (CC or newsletter)<select className={selectClass} value={filters.lastEmail} onChange={e => changeFilter('lastEmail', e.target.value as ContactFilters['lastEmail'])}><option value="any">Any</option><option value="never">Never tracked</option><option value="contacted">Has a tracked email</option></select></label>
                    <label className="grid gap-2 text-sm font-medium">Emailed on or after<Input className={inputClass} type="date" disabled={filters.lastEmail === 'never'} value={filters.since} onChange={e => changeFilter('since', e.target.value)} /></label>
                    <label className="grid gap-2 text-sm font-medium">Emailed on or before<Input className={inputClass} type="date" disabled={filters.lastEmail === 'never'} value={filters.until} onChange={e => changeFilter('until', e.target.value)} /></label>
                </div>

                <fieldset className="grid gap-4 border-t border-table-border pt-4">
                    <legend className={`pr-3 ${labelClass}`}>SmartEmailing filters</legend>
                    <p className="text-sm text-muted-foreground">Subscription status belongs to each mailing list. A contact can be subscribed to one list and unsubscribed from another. Select a list to filter its status.</p>
                    <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
                        <label className="grid gap-2 text-sm font-medium">Mailing list<select className={selectClass} value={filters.mailingList} onChange={e => changeFilter('mailingList', e.target.value)}><option value="">All lists</option>{mailingLists.map(([id, name]) => <option key={id} value={String(id)}>{name}</option>)}</select></label>
                        <label className="grid gap-2 text-sm font-medium">{filters.mailingList ? 'Subscription in selected list' : 'Subscriptions across lists'}<select className={selectClass} value={filters.subscription} onChange={e => changeFilter('subscription', e.target.value as ContactFilters['subscription'])}><option value="any">Any status</option><option value="subscribed">{filters.mailingList ? 'Subscribed' : 'Subscribed to at least one list'}</option><option value="unsubscribed">{filters.mailingList ? 'Unsubscribed' : 'Unsubscribed from at least one list'}</option><option value="blacklisted">Blacklisted</option><option value="unknown">No current data</option></select></label>
                        <label className="grid gap-2 text-sm font-medium">Current bounce status<select className={selectClass} value={filters.bounce} onChange={e => changeFilter('bounce', e.target.value as ContactFilters['bounce'])}><option value="any">Any status</option><option value="hard">Permanent bounce</option><option value="soft">Temporary bounce</option><option value="none">No bounce flag</option><option value="unknown">No current data</option></select></label>
                        <label className="grid gap-2 text-sm font-medium">Newsletter / campaign name<Input className={inputClass} type="search" maxLength={200} value={filters.campaign} onChange={e => changeFilter('campaign', e.target.value)} /></label>
                        <label className="grid gap-2 text-sm font-medium">Reported engagement<select className={selectClass} value={filters.engagement} onChange={e => changeFilter('engagement', e.target.value as ContactFilters['engagement'])}><option value="any">Any engagement</option><option value="opened">Open reported</option><option value="clicked">Click reported</option><option value="unopened">No open reported</option><option value="unclicked">No click reported</option></select></label>
                        <label className="grid gap-2 text-sm font-medium">Engagement on or after<Input className={inputClass} type="date" disabled={filters.engagement === 'any'} value={filters.engagementSince} onChange={e => changeFilter('engagementSince', e.target.value)} /></label>
                        <label className="grid gap-2 text-sm font-medium">Engagement on or before<Input className={inputClass} type="date" disabled={filters.engagement === 'any'} value={filters.engagementUntil} onChange={e => changeFilter('engagementUntil', e.target.value)} /></label>
                    </div>
                </fieldset>

                {filterError && <p role="alert" className="border-l-4 border-destructive bg-card-darker px-4 py-3 text-sm text-destructive">{filterError}</p>}
                <Button className="w-fit hover:cursor-pointer" variant="default" onClick={() => { setFilters({ ...emptyContactFilters }); setPage(1); setNotice(''); setError(''); setManualCopy('') }}>Reset filters</Button>

                <form className="grid gap-3 border-t border-table-border pt-4" aria-labelledby="save-segment-heading" onSubmit={e => { e.preventDefault(); void save() }}>
                    <h3 id="save-segment-heading" className={labelClass}>Save as segment</h3>
                    <div className="flex flex-wrap items-end gap-3">
                        <label className="grid gap-2 text-sm font-medium">Segment name<Input className={inputClass} required maxLength={100} value={segmentName} onChange={e => setSegmentName(e.target.value)} /></label>
                        <Button variant="default2" disabled={busy || !filtered.length || Boolean(filterError) || !segmentName.trim()} type="submit"><Save className="size-4" />Save filtered results as segment</Button>
                    </div>
                </form>
            </section>

            <section className="grid min-w-0 gap-4 border-t-2 border-primary p-6" aria-labelledby="email-results">
                <div className="flex flex-wrap items-center justify-between gap-3">
                    <h2 id="email-results" className={headingClass}>Filtered contacts ({rows.length})</h2>
                    <Button className="hover:cursor-pointer" variant="default2" disabled={busy || !emails.length} onClick={() => copy(emails.join(', '), `Copied ${emails.length} unique email addresses.`)}>
                        <Copy className="size-4" />Copy all emails ({emails.length})
                    </Button>
                </div>

                {invalidEmailCount > 0 && <p role="status" className="border-l-4 border-terracotta bg-card-darker px-4 py-3 text-sm">{invalidEmailCount} contacts have missing or invalid email addresses and are excluded from copying.</p>}

                <div className="overflow-x-auto border border-table-border">
                    <Table className="min-w-[40rem] table-fixed">
                        <TableHeader>
                            <TableRow className="border-b-2 border-primary bg-card-darker hover:bg-card-darker">
                                <TableHead className={labelClass}>Name</TableHead>
                                <TableHead className={labelClass}>Email</TableHead>
                                <TableHead className={`w-28 ${labelClass}`}>Role</TableHead>
                                <TableHead className={labelClass}>School</TableHead>
                                <TableHead className={`w-40 whitespace-normal ${labelClass}`}>Last email</TableHead>
                                <TableHead className={`sticky right-0 z-10 w-40 bg-card-darker ${labelClass}`}>Actions</TableHead>
                            </TableRow>
                        </TableHeader>
                        <TableBody>
                            {visibleRows.map(contact => (
                                <TableRow key={contact.id} className="group border-table-border hover:bg-row-hover">
                                    <TableCell className="whitespace-normal break-words font-medium">{contact.name}</TableCell>
                                    <TableCell className="whitespace-normal break-all text-muted-foreground">{contact.email}</TableCell>
                                    <TableCell>
                                        <span className="inline-block max-w-full truncate bg-sage px-2 py-0.5 text-xs text-primary" title={contact.role.replaceAll('_', ' ')}>
                                            {contact.role.replaceAll('_', ' ')}
                                        </span>
                                    </TableCell>
                                    <TableCell className="whitespace-normal break-words">{contact.school || '—'}</TableCell>
                                    <TableCell className="whitespace-normal text-muted-foreground">{timestamp(lastEmailAt(contact))}</TableCell>
                                    <TableCell className="sticky right-0 bg-card group-hover:bg-row-hover">
                                        <PageActionLink href={`/details/contacts/${contact.id}`}>View details</PageActionLink>
                                    </TableCell>
                                </TableRow>
                            ))}
                            {!rows.length && (
                                <TableRow>
                                    <TableCell colSpan={6} className="h-24 text-center text-muted-foreground">No matching contacts.</TableCell>
                                </TableRow>
                            )}
                        </TableBody>
                    </Table>
                </div>

                <nav aria-label="Contact result pages" className="flex items-center justify-end gap-3 text-sm">
                    <Button variant="default" disabled={currentPage <= 1} onClick={() => setPage(currentPage - 1)}>Previous</Button>
                    <span>Page {currentPage} of {pageCount}</span>
                    <Button variant="default" disabled={currentPage >= pageCount} onClick={() => setPage(currentPage + 1)}>Next</Button>
                </nav>
            </section>
        </div>

        <aside className="min-w-0" aria-labelledby="email-segments">
            <section className={`grid gap-4 p-6 ${cardClass}`} aria-labelledby="email-segments">
                <h2 id="email-segments" className={headingClass}>My saved segments</h2>
                {!segments.length && <p className="text-muted-foreground">No saved segments yet.</p>}
                <ul className="grid gap-3">{segments.map(segment => <li key={segment.id} className="flex flex-wrap items-center justify-between gap-3 border border-table-border bg-background/40 p-4">
                    <div>
                        <h3 className="font-medium">{segment.name}</h3>
                        <p className="text-sm text-muted-foreground">{segment.contactCount} contacts · saved {timestamp(segment.createdAt)}</p>
                    </div>
                    <div className="flex flex-wrap gap-3">
                        <Button variant="default" size="sm" disabled={busy} aria-expanded={Boolean(expandedSegments[segment.id])} aria-controls={`segment-people-${segment.id}`} onClick={() => openSegment(segment.id)}>{expandedSegments[segment.id] ? 'Hide snapshot' : 'View snapshot'}</Button>
                        <Button variant="default2" size="sm" disabled={busy} onClick={() => openSegment(segment.id, true)}><Copy className="size-4" />Copy emails</Button>
                        <Button variant="ghost" size="sm" offset={false} disabled={busy} aria-label={`Delete segment ${segment.name}`} onClick={() => removeSegment(segment)}><Trash className="size-4 text-destructive" /></Button>
                    </div>
                    {expandedSegments[segment.id] && <div id={`segment-people-${segment.id}`} className="w-full min-w-0 border-t border-table-border pt-3">
                        <ul aria-label={`People in ${segment.name}`} className="max-h-96 divide-y divide-table-border overflow-y-auto">
                            {expandedSegments[segment.id].contacts.map(contact => <li key={contact.id} className="grid gap-1 py-3">
                                <span className="font-medium">{contact.name}</span>
                                <span className="break-all text-sm text-muted-foreground">{contact.email}</span>
                                <span className="text-sm text-muted-foreground">{contact.role.replaceAll('_', ' ')}{contact.school ? ` · ${contact.school}` : ''}</span>
                            </li>)}
                            {!expandedSegments[segment.id].contacts.length && <li className="py-3 text-muted-foreground">No people in this segment.</li>}
                        </ul>
                    </div>}
                </li>)}</ul>
            </section>
        </aside>
    </div>
</div>
}
