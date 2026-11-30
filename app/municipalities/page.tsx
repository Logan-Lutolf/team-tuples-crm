import { DashboardTable } from '@/components/records/dashboard-table'
import { PageActionLink } from '@/components/records/page-action-link'
import { RecordLink } from '@/components/records/record-link'
import Link from 'next/link'
import { or } from '@prisma/orm-postgres/orm-client'
import { db } from '@/prisma/db'
import { Search } from '@/components/custom/searches/search'
import { Suspense } from 'react'
import { TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { Trash } from 'lucide-react'
import { MunicipalityTableContainer } from './municipality-table-container'

export default async function MunicipalitiesPage({ searchParams }: { searchParams?: Promise<{ search?: string; page?: string }> }) {
    const params = await searchParams
    const search = params?.search?.trim() ?? ''
    const requested = Number(params?.page ?? 1)
    const page = Number.isSafeInteger(requested) && requested > 0 ? requested : 1
    const pattern = `%${search.replace(/[\\%_]/g, '\\$&')}%`
    const query = search ? db.orm.public.Municipality.where(p => or(p.name.ilike(pattern), p.mayor.ilike(pattern))) : db.orm.public.Municipality
    const result = await query.orderBy([p => p.name.asc(), p => p.id.asc()]).offset((page - 1) * 20).limit(21).all().toArray()
    const rows = result.slice(0, 20)
    const href = (page: number) => `/municipalities?${new URLSearchParams({ search, page: String(page) })}`
    return <div className="m-10 flex min-w-0 flex-1 flex-col gap-4">
        <PageActionLink href="/create/municipalities" fullWidth>Add a Municipality</PageActionLink>

        <MunicipalityTableContainer/>
    </div>
}
