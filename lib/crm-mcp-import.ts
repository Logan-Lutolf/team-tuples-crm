import { and } from '@prisma/orm-postgres/orm-client'
import { createHmac } from 'node:crypto'
import { z } from 'zod'
import { SignJWT, jwtVerify } from 'jose'
import { db } from '@/prisma/db'

export const recordId = z.number().int().min(1).max(2147483647)
const name = z.string().trim().min(1).max(200)
const email = z.string().trim().toLowerCase().max(254).pipe(z.email())
const phone = z.string().trim().min(1).max(50)
export const schoolTypes = ['PRIMARY_SCHOOL', 'SECONDARY_SCHOOL'] as const
export const contactRoles = ['TEACHER', 'PRINCIPAL', 'SCHOOL_COORDINATOR'] as const
export const programTypes = db.enums.public.ProgramType.values

const schoolFields = { name, type: z.enum(schoolTypes), email: email.optional(), phone: phone.optional() }
const contactFields = { name, email, phone: phone.optional() }
const changes = z.array(z.discriminatedUnion('action', [
    z.strictObject({ action: z.literal('create_school'), ...schoolFields }),
    z.strictObject({ action: z.literal('update_school'), id: recordId, ...z.object(schoolFields).partial().shape }),
    z.strictObject({ action: z.literal('create_contact'), ...contactFields, schoolId: recordId, role: z.enum(contactRoles) }),
    z.strictObject({ action: z.literal('update_contact'), id: recordId, ...z.object(contactFields).partial().shape }),
    z.strictObject({ action: z.literal('create_participation'), name, schoolId: recordId, programId: recordId, programType: z.enum(programTypes) }),
])).min(1).max(25)

export const importInput = { changes }
type Changes = z.infer<typeof changes>

export class ImportError extends Error {}

export const escapeLike = (value: string) => value.replace(/[\\%_]/g, '\\$&')

export async function isAuthorized(orm: typeof db.orm.public, employeeId: number) {
    const employee = await orm.Employee.where({ personId: employeeId }).select('role', 'mustChangePassword').first()
    return Boolean(employee && !employee.mustChangePassword &&
        employee.role.some(role => role === 'ADMIN'))
}

function signingKey(secret: string) {
    // Domain separation keeps preview signatures separate from the credential sent by Claude.
    return createHmac('sha256', secret).update('crm-mcp import preview v1').digest()
}

function fingerprint(secret: string, value: unknown) {
    return createHmac('sha256', signingKey(secret)).update(JSON.stringify(value)).digest('hex')
}

export async function runImport(employeeId: number, secret: string, requestedChanges: Changes, token?: string) {
    const operations = changes.parse(requestedChanges)
    let approvedFingerprint: unknown
    if (token) {
        try {
            const { payload } = await jwtVerify(token, signingKey(secret), {
                algorithms: ['HS256'], audience: 'crm-mcp-import', subject: String(employeeId), requiredClaims: ['exp'],
            })
            approvedFingerprint = payload.fingerprint
            if (typeof approvedFingerprint !== 'string') throw new Error('Missing fingerprint')
        } catch {
            throw new ImportError('Invalid or expired preview. Preview the batch again.')
        }
    }

    return db.transaction(async tx => {
        if (token) {
            // Keep duplicate checks valid even when staff or another importer writes concurrently.
            await tx.query(db.raw.sql`SET LOCAL lock_timeout = '2s'`.affectedCount().build())
            await tx.query(db.raw.sql`LOCK TABLE public."Organization", public."Person", public."PersonRoles",
                public."Employee", public."Student", public."Program", public."Participation"
                IN SHARE ROW EXCLUSIVE MODE`.affectedCount().build())
            await tx.query(db.raw.sql`SELECT set_config('crm.editor_id', ${String(employeeId)}, true) AS editor,
                set_config('crm.mcp_import', 'on', true) AS source
                `.returnsRow({ editor: { codecId: 'pg/text@1' }, source: { codecId: 'pg/text@1' } }).build())
        }
        const orm = tx.orm.public
        if (!await isAuthorized(orm, employeeId)) throw new ImportError('The connector employee no longer has access.')

        const seen = new Set<string>()
        const plan = []
        for (const [index, operation] of operations.entries()) {
            const fail = (message: string): never => { throw new ImportError(`Row ${index + 1}: ${message}`) }
            const claim = (key: string) => {
                if (seen.has(key)) fail('This batch targets the same record or identity more than once.')
                seen.add(key)
            }
            const schoolId = 'schoolId' in operation ? operation.schoolId : undefined
            const school = schoolId ? await orm.Organization.where(s => and(s.id.eq(schoolId), s.type.in([...schoolTypes])))
                .select('id', 'name', 'type').first() : null
            if (schoolId && !school) fail('The school ID must refer to an existing primary or secondary school.')

            const { action, ...fields } = operation
            if ('id' in fields && Object.keys(fields).length === 1) fail('Provide at least one field to update.')
            switch (operation.action) {
                case 'create_school':
                case 'update_school': {
                    const current = operation.action === 'update_school' ?
                        await orm.Organization.where(o => and(o.id.eq(operation.id), o.type.in([...schoolTypes])))
                            .select('id', 'name', 'type', 'email', 'phone', 'updatedAt').first() : null
                    if (operation.action === 'update_school' && !current) fail('School not found.')
                    if (current) claim(`school-id:${current.id}`)
                    if (operation.name && operation.name.toLowerCase() !== current?.name.toLowerCase()) {
                        claim(`school-name:${operation.name.toLowerCase()}`)
                        if (await orm.Organization.where(s => s.name.ilike(escapeLike(operation.name!))).select('id').first()) {
                            fail('An organization with this name already exists. Search for the record and verify its ID.')
                        }
                    }
                    plan.push({ action, before: current ?? null, fields })
                    break
                }
                case 'create_contact':
                case 'update_contact': {
                    const current = operation.action === 'update_contact' ? await orm.Person.where({ id: operation.id })
                        .select('id', 'orgId', 'name', 'email', 'phone', 'updatedAt')
                        .include('personRole').first() : null
                    if (operation.action === 'update_contact' && (!current || !current.orgId ||
                        !contactRoles.some(role => role === current.personRole?.type) ||
                        await orm.Employee.where({ personId: operation.id }).select('personId').first() ||
                        await orm.Student.where({ personId: operation.id }).select('personId').first() ||
                        !await orm.Organization.where(s => and(s.id.eq(current.orgId!), s.type.in([...schoolTypes])))
                            .select('id').first())) fail('Eligible school contact not found.')
                    if (current) claim(`contact-id:${current.id}`)
                    if (operation.email) {
                        claim(`contact-email:${operation.email}`)
                        const matches = await orm.Person.where(p => p.email.ilike(escapeLike(operation.email!)))
                            .select('id').limit(2).all().toArray()
                        if (matches.some(match => match.id !== current?.id)) fail('A person with this email already exists.')
                    }
                    const contactSchool = schoolId ?? current?.orgId
                    const newName = operation.name
                    if (contactSchool && newName && newName.toLowerCase() !== current?.name.toLowerCase()) {
                        claim(`contact-name:${contactSchool}:${newName.toLowerCase()}`)
                        if (await orm.Person.where(p => and(p.orgId.eq(contactSchool), p.name.ilike(escapeLike(newName))))
                            .select('id').first()) fail('A person with this name already exists at this school. Verify the record before updating.')
                    }
                    // Keep credentials, student information, and unrelated person fields out of tool results.
                    const before = current && { id: current.id, orgId: current.orgId, name: current.name,
                        email: current.email, phone: current.phone, updatedAt: current.updatedAt }
                    plan.push({ action, before, fields, school })
                    break
                }
                case 'create_participation': {
                    const { programId, schoolId, name } = operation
                    const program = await orm.Program.where({ id: programId }).select('id', 'name').first()
                    if (!program) fail('Program not found.')
                    claim(`participation:${programId}:${schoolId}:${name.toLowerCase()}`)
                    if (await orm.Participation.where(p => and(p.programId.eq(programId), p.organizationId.eq(schoolId), p.name.ilike(escapeLike(name)))).select('id').first()) fail('This participation already exists.')
                    plan.push({ action, before: null, fields, school, program })
                    break
                }
            }
        }

        const digest = fingerprint(secret, plan)
        if (!token) {
            const previewToken = await new SignJWT({ fingerprint: digest }).setProtectedHeader({ alg: 'HS256' })
                .setSubject(String(employeeId)).setAudience('crm-mcp-import').setExpirationTime('10m').sign(signingKey(secret))
            return { plan, previewToken }
        }
        if (approvedFingerprint !== digest) throw new ImportError('Records changed since preview. Preview again before applying.')

        const applied = []
        for (const operation of operations) {
            switch (operation.action) {
                case 'create_school': {
                    const { name, type, email, phone } = operation
                    const school = await orm.Organization.create({ name, type, email, phone, updatedAt: new Date().toISOString(), })
                    applied.push({ action: operation.action, id: school.id })
                    break
                }
                case 'update_school': {
                    const { id, name, type, email, phone } = operation
                    await orm.Organization.where({ id }).update({ name, type, email, phone })
                    applied.push({ action: operation.action, id })
                    break
                }
                case 'create_contact': {
                    const { name, email, phone, schoolId, role } = operation
                    const person = await orm.Person.create({ name, email, phone, orgId: schoolId, updatedAt: new Date().toISOString(), })
                    await orm.PersonRoles.create({ personId: person.id, type: role })
                    applied.push({ action: operation.action, id: person.id })
                    break
                }
                case 'update_contact': {
                    const { id, name, email, phone } = operation
                    await orm.Person.where({ id }).update({ name, email, phone })
                    applied.push({ action: operation.action, id })
                    break
                }
                case 'create_participation': {
                    const { name, schoolId, programId, programType } = operation
                    const participation = await orm.Participation.create({ name, organizationId: schoolId, programId, programType })
                    applied.push({ action: operation.action, id: participation.id })
                    break
                }
            }
        }
        return { applied }
    })
}
