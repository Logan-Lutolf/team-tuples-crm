import Link from 'next/link'
import { redirect } from 'next/navigation'
import { currentEmployee } from '@/lib/current-employee'
import { Recommendations } from './recommendations'
import { Button } from '@/components/ui/button'

export default async function Dashboard({ searchParams }: {
    searchParams: Promise<{ view?: string }>
}) {
    const employee = await currentEmployee()
    if (!employee) redirect('/login')
    const organizationView = (await searchParams).view === 'organizations'

    return <>        
        <div className="m-6 grid gap-6 lg:m-10 font-lora">
            <div className="flex flex-row justify-between px-5">
                <nav aria-label="Recommendation view" className="flex gap-4">
                    <div className="relative">
                        <div className="absolute inset-0 translate-x-1 translate-y-1 bg-black" />
                        <Link href="/dashboard" aria-current={!organizationView ? 'page' : undefined} className="underline">
                            <Button variant="secondary" type="submit" className="relative px-8 cursor-pointer rounded-none hover:-translate-x-0.5 hover:-translate-y-0.5 hover:opacity-100 opacity-100 transition">Schools</Button>
                        </Link>
                        
                    </div>
                    <div className="relative">
                        <div className="absolute inset-0 translate-x-1 translate-y-1 bg-black" />
                        <Link href="/dashboard?view=organizations" aria-current={organizationView ? 'page' : undefined} className="underline">
                            <Button variant="secondary" type="submit" className="relative px-8 cursor-pointer rounded-none hover:-translate-x-0.5 hover:-translate-y-0.5 hover:opacity-100 opacity-100 transition">Other Organizations</Button>
                        </Link>
                    </div>

                    
                </nav>
                {employee.roles.includes('ADMIN') && 
                <div className="relative">
                    <div className="absolute inset-0 translate-x-1 translate-y-1 bg-black" />
                    <Link href="/audit-log" className="w-fit underline">
                        <Button variant="secondary" type="submit" className="relative px-8 cursor-pointer rounded-none hover:-translate-x-0.5 hover:-translate-y-0.5 hover:opacity-100 opacity-100 transition">Edit History</Button>
                    </Link>
                </div>
                }
            </div>
            <Recommendations organizationView={organizationView} />
        </div>
    </>
}
