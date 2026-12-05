import Link from 'next/link'
import { notFound } from 'next/navigation'
import { timeDetails } from '@/lib/detail-timing'
import { isRecordType } from '@/lib/record-links'
import { MunicipalityDetailsPage } from '../../pages/municipality-details-page'
import { OrganizationDetailsPage } from '@/app/details/pages/organization-details-page'
import { db } from '@/prisma/db'
import { PersonDetailsPage } from '../../pages/person-details-page'
import { EmployeeDetailsPage } from '../../pages/employee-details-page'
import { ProgramDetailsPage } from '../../pages/program-details-page'
import { BranchDetailsPage } from '../../pages/branch-details-page'
import { ParticipationDetailsPage } from '../../pages/participation-details-page'
import { PersonWithRole, SavedAttachment } from '@/app/types'
import { GET } from '@/app/api/upload/route'




async function loadRecord<T>(label: string, load: () => Promise<T>) {
    try { return await timeDetails(label, load) }
    catch (error) {
        if (error instanceof Error && [
            'School not found.', 'Contact not found.', 'This branch no longer exists.',
            'Program not found.', 'Municipality not found',
        ].includes(error.message)) notFound()
        throw error
    }
}


export default async function RecordPage({ params }: { params: Promise<{ type: string; id: string }> }) {
    var { type, id: rawId } = await params
    const id = Number(rawId)

    if (!isRecordType(type) || !/^\d+$/.test(rawId) || !Number.isSafeInteger(id) || id <= 0) notFound()
    let content
        if (type === 'schools') {
            const org = await db.orm.public.Organization.where({ id }).first()
            if (!org) notFound()

            const people = await db.orm.public.Person
                .include("personRole")
                .where({ orgId: id })
                .all()
                .toArray()

            const participations = await db.orm.public.Participation
                .where({ organizationId: id })
                .all()
                .toArray()

            const contacts: PersonWithRole[] = people.map((p) => ({
                ...p,
                personRole: p.personRole?.type ?? null,
            }))


            if (org == null || people == null || participations == null) return
            content = <OrganizationDetailsPage organization={org} participations={participations} contacts={contacts}/>
        } 
        
        else if (type === 'contacts') {
            const person = await db.orm.public.Person.include("employee").where({ id }).first()

        
            if (!person || person.employee) notFound()   

            const participationRows = await db.orm.public.ParticipationContacts
                .where({ personId: id })
                .include("participation")
                .all()
                .toArray()

            const participations = participationRows.map((row) => row.participation)

            const interactions = await db.orm.public.Interaction
                .include("program")
                .where({ personId: id })
                .all()
                .toArray()


                const employeeIds = [
                ...new Set(interactions.map((i) => i.employeeId).filter((x): x is number => x != null)),
            ]

            const staff = await Promise.all(
                employeeIds.map((eid) => db.orm.public.Person.where({ id: eid }).first())
            )
            const nameById = new Map(
                staff.filter((p): p is NonNullable<typeof p> => p != null).map((p) => [p.id, p.name])
            )

            const rows = interactions.map((i) => ({
                ...i,
                employeeName: i.employeeId != null ? nameById.get(i.employeeId) ?? "Unknown" : "Unknown",
                personName: person.name, 
                programName: i.program?.name ?? "—",
            }))


            content = <PersonDetailsPage key={id} person={person} participations={participations} interactions={rows}/>
        } 
        
        else if (type === 'branches') {
            const branch = await db.orm.public.Branch.where({id: id}).first()
            if (!branch  ) return 
            
            const people = await db.orm.public.Person
                .include("employee")
                .include("personRole")
                .where({ branchName: branch.name })
                .all()
                .toArray()

            const employees = people
                .filter((p): p is typeof p & { employee: NonNullable<typeof p.employee> } =>p.employee != null
            )
            .map(({ employee, personRole: _r, ...person }) => {
                const { password: _pw, ...safeEmployee } = employee
                return { ...person, employee: safeEmployee }
            })

            const contacts: PersonWithRole[] = people
                .filter((p) => p.employee == null)
                .map(({ employee: _e, personRole, ...person }) => ({
                    ...person,
                    personRole: personRole?.type ?? null,
                }))


            if (!contacts || !employees) return

            
            content = <BranchDetailsPage branch={branch} employees={employees} contacts={contacts} />
        } else if (type === 'programs') {
            const program = await db.orm.public.Program.where({id: id}).first()
            if (!program) return

            content = <ProgramDetailsPage program={program} />
        } else if (type === 'municipalities') {
            const municipality = await db.orm.public.Municipality.where({id: id}).first()
            const municipalityPrograms = await db.orm.public.MunicipalityPrograms.where({municipalityId: id}).all().toArray()

            if (!municipalityPrograms) return

            const programIds = [
                ...new Set(municipalityPrograms.map((i) => i.programId).filter((x): x is number => x != null)),
            ]

            const results = await Promise.all(
                programIds.map((programId) =>
                    db.orm.public.Program.where({ id: programId }).first()
                )
            )
            const programs = results.filter((p) => p !== null)

            if (!municipality || !programs) return

            content = <MunicipalityDetailsPage municipality={municipality} programs={programs}/>
        } else if (type === 'participations') {

            const participation = await db.orm.public.Participation.where({id: id}).first()
            const partContacts = await db.orm.public.ParticipationContacts.where({participationId: id}).all().toArray()

            const people = await Promise.all(
                partContacts.map((pc) =>
                db.orm.public.Person
                .include("personRole")
                .include("student")
                .where({ id: pc.personId })
                .first()
                )
            )

            const students = people
                .filter((p): p is NonNullable<typeof p> => p != null)
                .filter(
                    (p): p is typeof p & { student: NonNullable<typeof p.student> } =>
                    p.student != null
                )


            const files = await db.orm.public.File.where({ participationId: id }).all().toArray()

            const attachments: SavedAttachment[] = files.map((f) => ({
                id: f.id,
                name: f.name,
                size: f.size,
                type: f.type,
                url: `/api/files/${f.id}`,
            }))

            if (participation && students && files && attachments) {
                content = <ParticipationDetailsPage part={participation} contacts={students} attachments={attachments} />
            }
        } 
        else {
            const person = await db.orm.public.Person.include("employee").where({id: id}).first()
            const employee = await db.orm.public.Employee.where({personId: id}).first()
            
            const assignments = await db.orm.public.EmployeeAssignment
                .where({ employeeId: id })
                .all()

            const participationRows = await db.orm.public.ParticipationEmployees
                .where({ employeeId: id })
                .include("participation")
                .all()
            const participations = participationRows.map((row) => row.participation)

            const interactions = await db.orm.public.Interaction
                .include("program")
                .where({ employeeId: id })
                .all()
                .toArray()

            // One query per distinct employee, not per interaction
            const contactIds = [
                ...new Set(interactions.map((i) => i.personId).filter((x): x is number => x != null)),
            ]

            const staff = await Promise.all(
                contactIds.map((cid) => db.orm.public.Person.where({ id: cid }).first())
            )
            const nameById = new Map(
                staff.filter((p): p is NonNullable<typeof p> => p != null).map((p) => [p.id, p.name])
            )

            const rows = interactions.map((i) => ({
                ...i,
                personName: i.personId != null ? nameById.get(i.personId) ?? "Unknown" : "Unknown",
                programName: i.program?.name ?? "—",
            }))




            if (person == null || assignments == null || participations == null || employee == null || rows == null) return
            
            content = <EmployeeDetailsPage person={person} employee={employee} assignments={assignments} participations={participations} interactions={rows} />
        
        }
    var list = type === 'employees' ? '/employee-management' : `/${type}`
    list = type === 'participations' ? '/program-instances' : `/${type}`
    return <div className="m-10 grid gap-6"><Link href={list} className="w-fit underline">Back to {type}</Link><div>{content}</div></div>
}
