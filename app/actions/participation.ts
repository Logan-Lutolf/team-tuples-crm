"use server"

import { db } from "@/prisma/db";
import z from "zod";
import { refresh } from "next/cache";
import { ProgramTypes, StatusTypes } from "../types";
import { PutObjectCommand } from "@aws-sdk/client-s3";
import { uploadFile } from "@/app/actions/upload";
import { camelCaseIt } from "@/lib/utils";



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

class ParticipationError extends Error {}

export async function createParticipation(formData: FormData, type: ProgramTypes, attachments?: File[]) {
    // ...auth check here...

    // --- parse + validate (unchanged) ---
    const rawData = Object.fromEntries(formData)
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
        return { result: "Error", message: `Failed to create ${camelCaseIt(type)}: invalid form data.` }
    }

    const files: File[] = attachments?.length
        ? attachments
        : (formData.getAll("attachments") as unknown[]).filter(
            (f): f is File => f instanceof File && f.size > 0
        )

    const MAX_FILE_SIZE = 4 * 1024 * 1024
    for (const file of files) {
        if (file.size > MAX_FILE_SIZE) {
            return { result: "Error", message: `${file.name} is too large (max 4 MB).` }
        }
    }

    const { name, coordinator, contact, org, students: studentList, notes, startDate, endDate } = parsed.data

    // --- all DB writes in one transaction ---
    let participationId: number
    try {
        participationId = await db.transaction(async (tx) => {
            const contactResult = await tx.orm.public.Person.where({ id: contact }).first()
            const coordinatorResult = await tx.orm.public.Employee.where({ personId: coordinator }).first()
            const orgResult = await tx.orm.public.Organization.where({ id: org }).first()

            if (!contactResult || !coordinatorResult || !orgResult) {
                throw new ParticipationError("org, contact, or coordinator not found.")
            }

            const participation = await tx.orm.public.Participation.create({
                name,
                startDate,
                endDate,
                programType: type, // confirm this matches the ProgramType enum
                notes,
                organizationId: orgResult.id,
            })

            await tx.orm.public.ParticipationEmployees.create({
                participationId: participation.id,
                employeeId: coordinatorResult.personId,
            })

            await tx.orm.public.ParticipationContacts.create({
                participationId: participation.id,
                personId: contactResult.id,
            })

            for (const s of studentList) {
                const person = await tx.orm.public.Person.create({
                    name: s.name,
                    dob: s.dob,
                    email: s.email,
                    phone: s.phone,
                    orgId: s.org ? Number(s.org) : null,
                    updatedAt: new Date().toISOString(),
                })

                await tx.orm.public.Student.create({
                    personId: person.id,
                    guardianEmail: s.guardianEmail,
                    guardianPhone: s.guardianPhone,
                })

                await tx.orm.public.ParticipationContacts.create({
                    participationId: participation.id,
                    personId: person.id,
                })
            }

            return participation.id
        })
    } catch (error) {
        if (error instanceof ParticipationError) {
            return { result: "Error", message: `Failed to create ${camelCaseIt(type)}: ${error.message}` }
        }
        console.log(error)
        return { result: "Error", message: `Failed to create ${camelCaseIt(type)}.` }
    }

    // --- uploads after commit ---
    for (const file of files) {
        const result = await uploadFile(file, participationId)
        if (!result.ok) {
            refresh()
            return {
                result: "Error",
                message: `Participation was created, but uploading "${file.name}" failed: ${result.error}`,
            }
        }
    }

    refresh()
    return { result: "Success", message: `${camelCaseIt(type)} instance creation successful.` }
}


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

// Add file editing later
const updateSchema = theatreSchema.partial()
export async function updateParticipation(formData: FormData, id: number) {
    const parsed = updateSchema.safeParse(Object.fromEntries(formData))
    
    if (!parsed.data) return {result: "Error", message: "Branch update failed."}
    const {...scalars} = parsed.data

    try {
        const part = await db.orm.public.Participation.where({id: id}).update(scalars)
        
        if (part) {
            refresh()
            return {result: "Success", message: "Participation update successful."}
        }
        else return {result: "Error", message: "Participation update failed."}
    }
    catch (error) {
        console.log(error)
        return {result: "Error", message: "Participation update failed."}
    }
}


const optionalId = z.preprocess(
  v => (v === undefined || v === "" ? undefined : Number(v)),
  z.number().int().positive().optional()
)

const involvementsSchema = z.object({
  coordinator: optionalId,   // Employee.personId
  contact: optionalId,       // Person.id
  org: optionalId,           // Organization.id
})

export async function updateParticipation2(formData: FormData, id: number) {
  const parsed = involvementsSchema.safeParse(Object.fromEntries(formData))
  if (!parsed.success) {
    console.log(parsed.error.flatten())
    return { result: "error", message: "Invalid input." }
  }
  const { coordinator, contact, org } = parsed.data

  try {
    await db.transaction(async (tx) => {
      if (org !== undefined) {
        await tx.orm.public.Participation.where({ id }).update({ organizationId: org })
      }

      if (coordinator !== undefined) {
        // single coordinator per participation: replace existing rows
        await tx.orm.public.ParticipationEmployees.where({ participationId: id }).delete()
        await tx.orm.public.ParticipationEmployees.create({ participationId: id, employeeId: coordinator })
      }

      if (contact !== undefined) {
        await tx.orm.public.ParticipationContacts.where({ participationId: id }).delete()
        await tx.orm.public.ParticipationContacts.create({ participationId: id, personId: contact })
      }
    })

    refresh()
    return { result: "success", message: "Participation update successful." }
  } catch (error) {
    console.log(error)
    return { result: "error", message: "Participation update failed." }
  }
}