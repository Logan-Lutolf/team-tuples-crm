"use server"

import z from "zod"
import { PROGRAM_TYPES } from "../types"
import { db } from "@/prisma/db"
import { refresh } from "next/cache"

const programSchema = z.object({
    // name: z.enum(PROGRAM_TYPES),
    name: z.string().nonempty(),
    description: z.string()
})

const programUpdateSchema = programSchema.partial()

export async function updateProgram(formData: FormData, id: number) {
    const parsed = programUpdateSchema.safeParse(Object.fromEntries(formData))
    
    if (!parsed.data) return {result: "Error", message: "Program update failed."}
    const {...scalars} = parsed.data

    try {
        const program = await db.orm.public.Program.where({id: id}).update(scalars)
        
        if (program) { 
            refresh()
            return {result: "Success", message: "Program updated successfully."}
        }
        else return {result: "Error", message: "Program update failed."}
    }   
    catch (error) {
        console.log(error)
        return {result: "Error", message: "Program update failed: " + error} 
    }
}


export async function createProgram(formData: FormData) {
    const parsed = programSchema.safeParse(Object.fromEntries(formData))

    if (!parsed.data) return {result: "Error", message: "Program creation failed: Form validation error."}
    const {...scalars} = parsed.data

    try {
        const program = await db.orm.public.Program.create({...scalars, updatedAt: new Date().toISOString()})
        
        if (program) { 
            refresh()
            return {result: "Success", message: "Program created successfully."}
        }
        else return {result: "Error", message: "Program creation failed."}
    }   
    catch (error) {
        console.log(error)
        return {result: "Error", message: "Program update failed: " + error} 
    }
}