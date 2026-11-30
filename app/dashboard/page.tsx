import Link from 'next/link'
import { redirect } from 'next/navigation'
import { currentEmployee } from '@/lib/current-employee'
import { AdminDashboardContainer } from './containers/admin-dashboard-container'
import { Recommendations } from './recommendations'
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from '@/components/ui/accordion'
import { RefreshCw } from 'lucide-react'

export default async function Dashboard({ searchParams }: {
    searchParams: Promise<{ view?: string }>
}) {
    const employee = await currentEmployee()
    if (!employee) redirect('/login')
    const organizationView = (await searchParams).view === 'organizations'

    return <>
        {/* {employee.roles.includes('ADMIN') && <AdminDashboardContainer />} */}
        
        <div className="m-6 grid gap-6 lg:m-10">
            <div className="bg-primary text-white p-3 rounded-xl max-w-fit">
                <h1 className="text-lg">Announcement: Updates have moved to their own page.</h1>
                <p className="text-sm">Navigate to the updates page using the profile picture dropdown menu.</p>
            </div>
            
            
            <nav aria-label="Recommendation view" className="flex gap-4">
                <Link href="/dashboard" aria-current={!organizationView ? 'page' : undefined} className="underline">Schools</Link>
                <Link href="/dashboard?view=organizations" aria-current={organizationView ? 'page' : undefined} className="underline">Other organizations</Link>
            </nav>
            {employee.roles.includes('ADMIN') && <Link href="/audit-log" className="w-fit underline">Edit history</Link>}
            <Recommendations organizationView={organizationView} />
        </div>
    </>
}
