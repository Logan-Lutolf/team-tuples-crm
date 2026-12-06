"use server"

import { db } from "@/prisma/db";
import z from "zod";
import { refresh } from "next/cache";
import { ProgramTypes, StatusTypes } from "../types";
import { PutObjectCommand } from "@aws-sdk/client-s3";
import { uploadFile } from "@/app/api/upload/route";



const studentSchema = z.object({
    name: z.string().min(1),
    dob: z.string(),
    org: z.preprocess(
        v => (v === undefined || v === "" || Number(v) <= 0 ? undefined : Number(v)),
        z.number().int().positive().optional()
    ),
    email: z.email().or(z.literal("")).optional(),
    phone: z.string().optional(),
    guardianEmail: z.string().or(z.literal("")),
    guardianPhone: z.string().or(z.literal(""))
})


const theatreSchema = z.object({
    name: z.string().or(z.literal("")),
    coordinator: z.coerce.number(),
    contact: z.coerce.number(),
    org: z.coerce.number(),
    students: z.array(studentSchema),
    notes: z.string().optional(),
    startDate: z.string(),
    endDate: z.string().or(z.literal("")).optional(),
    attachments: z.array(z.instanceof(File)).optional()
})

export async function addTheatreInstance(formData: FormData, attachments?: File[]) {
    // 1. Parse formData into object using schema
    const rawData = Object.fromEntries(formData)
    
    let students: unknown = []
    try {
        students = JSON.parse(String(rawData.students ?? "[]"))
    } catch {
        return { result: "Error", message: "Invalid students data." }
    }

    const parsed = theatreSchema.safeParse({ ...rawData, students })
    if (!parsed.success) {
        console.log(parsed.error.issues)
        return { result: "Error", message: "Failed to create theatre participation: invalid form data." }
    }


    const { name, coordinator, contact, org, students: studentList, notes, startDate, endDate } = parsed.data
    try {
    // 2. Find necessary entities
        // 2a. Find contact; error if not found
        const contactResult = await db.orm.public.Person.where({id: contact}).first()

        // 2b. Find coordinator; error if not found
        const coordinatorResult = await db.orm.public.Person.where({id: coordinator}).first()

        // 2c. Find organization; error if not found
        const orgResult = await db.orm.public.Organization.where({id: org}).first()

        if (!contactResult || !coordinatorResult || !orgResult) 
            return {result: "Error", message: "Failed to create theatre participation: org, contact, or coordinator not found."}
    
    // 3. Create participation
        const participation = await db.orm.public.Participation.create({
            name: name,
            startDate: startDate,
            endDate: endDate, 
            programType: "MEMORY_OF_NATIONS_THEATRE",
            notes: notes,
            organizationId: orgResult.id
        })

        if (!participation) return {result: "Error", message: "Failed to create theatre participation."}

        // Add files to S3 bucket and their keys to Files table


    // 4. Add coordinator to ParticipationEmployees
        const partEmp = await db.orm.public.ParticipationEmployees.create({
            participationId: participation.id,
            employeeId: coordinatorResult.id
        })

        if (!partEmp) 
            return {result: "Error", message: "Failed to create theatre participation: Adding to ParticipationEmployees table failed."}

    // 5. Add contact to ParticipationContacts
        const partCont = await db.orm.public.ParticipationContacts.create({
            participationId: participation.id,
            personId: contactResult.id
        })

        if (!partCont) 
            return {result: "Error", message: "Failed to create theatre participation: Adding to ParticipationContacts table failed."}

    // 6. Create all students (iterate through array)
        for (const s of studentList) {
            // 6a. Create person
            const person = await db.orm.public.Person.create({
                name: s.name,
                dob: s.dob,
                email: s.email,
                phone: s.phone,
                orgId: s.org ? Number(s.org) : null,
            })

            if (!person) 
                return {result: "Error", message: "Failed to create theatre participation: Error addding student to Person table."}

            // 6b. Create student
            const student = await db.orm.public.Student.create({
                personId: person.id,
                guardianEmail: s.guardianEmail,
                guardianPhone: s.guardianPhone
            })

            if (!student)
                return {result: "Error", message: "Failed to create theatre participation: Error addding student to Student table."}

            // 6c. Add person to ParticipationContacts
            const studentPart = await db.orm.public.ParticipationContacts.create({
                personId: person.id,
                participationId: participation.id
            })
            
            if (!studentPart)
                return {result: "Error", message: "Failed to create theatre participation: Error adding to ParticipationContacts table."}
        }

        refresh()
        return {result: "Success", message: "Theatre instance creation successfull."}
    }
    catch (error) {
        console.log(error)
        return {result: "Error", message: "" + error}
    }
}











export async function addSoonInstance(formData: FormData, attachments?: File[]) {
    // 1. Parse formData into object using schema
    const rawData = Object.fromEntries(formData)
    // Files aren't part of the schema; they're handled separately below
    delete rawData.attachments

    let students: unknown = []
    try {
        students = JSON.parse(String(rawData.students ?? "[]"))
    } catch {
        return { result: "Error", message: "Invalid students data." }
    }

    const parsed = theatreSchema.safeParse({ ...rawData, students })
    if (!parsed.success) {
        console.log(parsed.error.issues)
        return { result: "Error", message: "Failed to create stories of our neighbors participation: invalid form data." }
    }

    // Accept files either as the second argument or appended to the FormData as "attachments"
    const files: File[] = (attachments?.length
        ? attachments
        : (formData.getAll("attachments") as unknown[]).filter(
            (f): f is File => f instanceof File && f.size > 0
        )
    )

    // Validate files BEFORE creating anything so a bad file doesn't leave a half-created record
    const MAX_FILE_SIZE = 4 * 1024 * 1024
    for (const file of files) {
        if (file.size > MAX_FILE_SIZE) {
            return { result: "Error", message: `${file.name} is too large (max 4 MB).` }
        }
    }

    const { name, coordinator, contact, org, students: studentList, notes, startDate, endDate } = parsed.data
    try {
    // 2. Find necessary entities
        // 2a. Find contact; error if not found
        const contactResult = await db.orm.public.Person.where({id: contact}).first()

        // 2b. Find coordinator; error if not found
        const coordinatorResult = await db.orm.public.Person.where({id: coordinator}).first()

        // 2c. Find organization; error if not found
        const orgResult = await db.orm.public.Organization.where({id: org}).first()

        if (!contactResult || !coordinatorResult || !orgResult)
            return {result: "Error", message: "Failed to create stories of our neighbors participation: org, contact, or coordinator not found."}

    // 3. Create participation
        const participation = await db.orm.public.Participation.create({
            name: name,
            startDate: startDate,
            endDate: endDate,
            programType: "STORIES_OF_OUR_NEIGHBORS",
            notes: notes,
            organizationId: orgResult.id
        })

        if (!participation) return {result: "Error", message: "Failed to create stories of our neighbors participation."}

    // 4. Add coordinator to ParticipationEmployees
        const partEmp = await db.orm.public.ParticipationEmployees.create({
            participationId: participation.id,
            employeeId: coordinatorResult.id
        })

        if (!partEmp)
            return {result: "Error", message: "Failed to create stories of our neighbors participation: Adding to ParticipationEmployees table failed."}

    // 5. Add contact to ParticipationContacts
        const partCont = await db.orm.public.ParticipationContacts.create({
            participationId: participation.id,
            personId: contactResult.id
        })

        if (!partCont)
            return {result: "Error", message: "Failed to create stories of our neighbors participation: Adding to ParticipationContacts table failed."}

    // 6. Create all students (iterate through array)
        for (const s of studentList) {
            // 6a. Create person
            const person = await db.orm.public.Person.create({
                name: s.name,
                dob: s.dob,
                email: s.email,
                phone: s.phone,
                orgId: s.org ? Number(s.org) : null,
            })

            if (!person)
                return {result: "Error", message: "Failed to create stories of our neighbors participation: Error addding student to Person table."}

            // 6b. Create student
            const student = await db.orm.public.Student.create({
                personId: person.id,
                guardianEmail: s.guardianEmail,
                guardianPhone: s.guardianPhone
            })

            if (!student)
                return {result: "Error", message: "Failed to create stories of our neighbors participation: Error addding student to Student table."}

            // 6c. Add person to ParticipationContacts
            const studentPart = await db.orm.public.ParticipationContacts.create({
                personId: person.id,
                participationId: participation.id
            })

            if (!studentPart)
                return {result: "Error", message: "Failed to create stories of our neighbors participation: Error adding to ParticipationContacts table."}
        }

    // 7. Upload files LAST, once all DB writes have succeeded.
        //    uploadFile returns { ok, ... } (always truthy), so check result.ok.
        for (const file of files) {
            const result = await uploadFile(file, participation.id)
            if (!result.ok) {
                refresh()
                return {
                    result: "Error",
                    message: `Participation was created, but uploading "${file.name}" failed: ${result.error}`
                }
            }
        }

        refresh()
        return {result: "Success", message: "Stories of Our Neighbors instance creation successfull."}
    }
    catch (error) {
        console.log(error)
        return {result: "Error", message: "" + error}
    }
}















// Update those that are involved in a participation
export async function updateParticipationInvolvements(formData: FormData, partId: number) {
    const newOrg = formData.get("org") as string
    // const newContact = formData.get("contact") as string
    // const newCoordinator = formData.get("coordinator") as string

    try {
        const participation = await db.orm.public.Participation.where({id: partId}).update({
            organizationId: Number(newOrg),
        })

        if (participation) {
            refresh()
            return {result: "Success", message: "Participation update successful."}
        }
        else return {result: "Error", message: "Participation update error: Participation not found."}
    }
    catch (error) {
        console.log(error)
        return {result: "Error", message: "" + error}
    }
}


// Update startDate, endDate, and status of participation
export async function updateParticipationOtherInformation(formData: FormData, partId: number) {
    const newStatus = formData.get("status") as string
    const newStartDate = formData.get("startDate") as string
    const newEndDate = formData.get("endDate") as string

    try {
        const participation = await db.orm.public.Participation.where({id: partId}).update({
            status: newStatus as StatusTypes,
            startDate: newStartDate,
            endDate: newEndDate
        })

        if (participation) {
            refresh()
            return {result: "Success", message: "Participation update successful."}
        }
        else return {result: "Error", message: "Participation update error: Participation not found."}
    }
    catch (error) {
        console.log(error)
        return {result: "Error", message: "" + error}
    }
}



export async function updateParticipationNotes(formData: FormData, partId: number) {
    const notes = formData.get("notes") as string

    try {
        const participation = await db.orm.public.Participation.where({id: partId}).update({
            notes: notes
        })

        if (participation) {
            refresh()
            return {result: "Success", message: "Participation update successful."}
        }
        else return {result: "Error", message: "Participation update error: Participation not found."}
    }
    catch (error) {
        console.log(error)
        return {result: "Error", message: "" + error}
    }
}


export async function updateParticipationNameAndType(formData: FormData, partId: number) {
    // const type = formData.get("type") as ProgramTypes
    const name = formData.get("name") as string

    try {
        const participation = await db.orm.public.Participation.where({id: partId}).update({
            // programType: type,
            name: name
        })

        if (participation) {
            refresh()
            return {result: "Success", message: "Participation update successful."}
        }
        else return {result: "Error", message: "Participation update error: Participation not found."}
    }
    catch (error) {
        console.log(error)
        return {result: "Error", message: "" + error}
    }
}


















/* CHARLOTTE'S STANDARD VERSION */

export async function createParticipation(formData: FormData, type: ProgramTypes[number], attachments?: File[]) {
    // 1. Parse formData into object using schema
    const rawData = Object.fromEntries(formData)
    // Files aren't part of the schema; they're handled separately below
    delete rawData.attachments

    let students: unknown = []
    try {
        students = JSON.parse(String(rawData.students ?? "[]"))
    } catch {
        return { result: "Error", message: "Invalid students data." }
    }

    const parsed = theatreSchema.safeParse({ ...rawData, students })
    if (!parsed.success) {
        console.log(parsed.error.issues)
        return { result: "Error", message: "Failed to create stories of our neighbors participation: invalid form data." }
    }

    // Accept files either as the second argument or appended to the FormData as "attachments"
    const files: File[] = (attachments?.length
        ? attachments
        : (formData.getAll("attachments") as unknown[]).filter(
            (f): f is File => f instanceof File && f.size > 0
        )
    )

    // Validate files BEFORE creating anything so a bad file doesn't leave a half-created record
    const MAX_FILE_SIZE = 4 * 1024 * 1024
    for (const file of files) {
        if (file.size > MAX_FILE_SIZE) {
            return { result: "Error", message: `${file.name} is too large (max 4 MB).` }
        }
    }

    const { name, coordinator, contact, org, students: studentList, notes, startDate, endDate } = parsed.data
    try {
    // 2. Find necessary entities
        // 2a. Find contact; error if not found
        const contactResult = await db.orm.public.Person.where({id: contact}).first()

        // 2b. Find coordinator; error if not found
        const coordinatorResult = await db.orm.public.Person.where({id: coordinator}).first()

        // 2c. Find organization; error if not found
        const orgResult = await db.orm.public.Organization.where({id: org}).first()

        if (!contactResult || !coordinatorResult || !orgResult)
            return {result: "Error", message: "Failed to create stories of our neighbors participation: org, contact, or coordinator not found."}

    // 3. Create participation
        const participation = await db.orm.public.Participation.create({
            name: name,
            startDate: startDate,
            endDate: endDate,
            programType: "STORIES_OF_OUR_NEIGHBORS",
            notes: notes,
            organizationId: orgResult.id
        })

        if (!participation) return {result: "Error", message: "Failed to create stories of our neighbors participation."}

    // 4. Add coordinator to ParticipationEmployees
        const partEmp = await db.orm.public.ParticipationEmployees.create({
            participationId: participation.id,
            employeeId: coordinatorResult.id
        })

        if (!partEmp)
            return {result: "Error", message: "Failed to create stories of our neighbors participation: Adding to ParticipationEmployees table failed."}

    // 5. Add contact to ParticipationContacts
        const partCont = await db.orm.public.ParticipationContacts.create({
            participationId: participation.id,
            personId: contactResult.id
        })

        if (!partCont)
            return {result: "Error", message: "Failed to create stories of our neighbors participation: Adding to ParticipationContacts table failed."}

    // 6. Create all students (iterate through array)
        for (const s of studentList) {
            // 6a. Create person
            const person = await db.orm.public.Person.create({
                name: s.name,
                dob: s.dob,
                email: s.email,
                phone: s.phone,
                orgId: s.org ? Number(s.org) : null,
            })

            if (!person)
                return {result: "Error", message: "Failed to create stories of our neighbors participation: Error addding student to Person table."}

            // 6b. Create student
            const student = await db.orm.public.Student.create({
                personId: person.id,
                guardianEmail: s.guardianEmail,
                guardianPhone: s.guardianPhone
            })

            if (!student)
                return {result: "Error", message: "Failed to create stories of our neighbors participation: Error addding student to Student table."}

            // 6c. Add person to ParticipationContacts
            const studentPart = await db.orm.public.ParticipationContacts.create({
                personId: person.id,
                participationId: participation.id
            })

            if (!studentPart)
                return {result: "Error", message: "Failed to create stories of our neighbors participation: Error adding to ParticipationContacts table."}
        }

    // 7. Upload files LAST, once all DB writes have succeeded.
        //    uploadFile returns { ok, ... } (always truthy), so check result.ok.
        for (const file of files) {
            const result = await uploadFile(file, participation.id)
            if (!result.ok) {
                refresh()
                return {
                    result: "Error",
                    message: `Participation was created, but uploading "${file.name}" failed: ${result.error}`
                }
            }
        }

        refresh()
        return {result: "Success", message: "Stories of Our Neighbors instance creation successfull."}
    }
    catch (error) {
        console.log(error)
        return {result: "Error", message: "" + error}
    }
}








// export async function deleteParticipation(id: number) {
//     try {
//         const partContacts = await db.orm.public.ParticipationContacts.where({participationId: id}).deleteAll()
//         const partEmployees = await db.orm.public.ParticipationEmployees.where({participationId: id}).deleteAll()
//         const partFiles = await db.orm.public.File.where({participationId: id}).deleteAll()

//         if (!partContacts || !partEmployees || !partFiles) {
//             return {result: "Error", message: "Participation deletion failed: Error deleting from related tables."}
//         }


//         const part = await db.orm.public.Participation.where({id: id}).delete()
        
//         if (!part) return {result: "Error", message: "Participation deletion failed: Participation not found."}
//         else {
//             refresh()
//             return {result: "Success", message: "Participation deletion successful."}
//         }

//     }
//     catch (error) {
//         console.log(error)
//         return {result: "Error", message: "Participation deletion failed:  + error"}
//     } 
// }

export async function deleteParticipation(id: number) {
    try {
        const deleted = await db.transaction(async (tx) => {
            await tx.orm.public.ParticipationContacts.where({ participationId: id }).deleteAll()
            await tx.orm.public.ParticipationEmployees.where({ participationId: id }).deleteAll()
            await tx.orm.public.File.where({ participationId: id }).deleteAll()

            return tx.orm.public.Participation.where({ id }).delete()
        })

        if (!deleted) {
            return { result: "Error", message: "Participation deletion failed: Participation not found." }
        }

        // Side effects only after commit
        refresh()
        return { result: "Success", message: "Participation deletion successful." }
    } catch (error) {
        console.log(error)
        return { result: "Error", message: `Participation deletion failed: ${error}` }
    }
}
