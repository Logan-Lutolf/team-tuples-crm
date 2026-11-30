"use server"

import { db } from "@/prisma/db"
import { refresh } from "next/cache"
import z from "zod"

const municipalitySchema = z.object({
    name: z.string().nonempty(),
    mayor: z.string()
})

const municipalityUpdateSchema = municipalitySchema.partial()

export async function updateMunicipality(formData: FormData, id: number) {
    const parsed = municipalityUpdateSchema.safeParse(Object.fromEntries(formData))
    
    if (!parsed.data) return {result: "Error", message: "Municipality update failed."}
    const {...scalars} = parsed.data

    try {
        const municipality = await db.orm.public.Municipality.where({id: id}).update(scalars)
        
        if (municipality) { 
            refresh()
            return {result: "Success", message: "Municipality updated successfully."}
        }
        else return {result: "Error", message: "Municipality update failed."}
    }   
    catch (error) {
        console.log(error)
        return {result: "Error", message: "Municipality update failed: " + error} 
    }
}

export async function createMunicipality(formData: FormData) {
    const parsed = municipalitySchema.safeParse(Object.fromEntries(formData))

    if (!parsed.data) return {result: "Error", message: "Municipality creation failed: Form validation error."}
    const {...scalars} = parsed.data

    try {
        const municipality = await db.orm.public.Municipality.create(scalars)
        
        if (municipality) { 
            refresh()
            return {result: "Success", message: "Municipality creation successfully."}
        }
        else return {result: "Error", message: "Municipality creation failed."}
    }
    catch (error) {
        console.log(error)
        return {result: "Error", message: "Municipality creation failed: " + error} 
    }
}
