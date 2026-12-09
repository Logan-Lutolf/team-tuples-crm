"use server"

import { db } from "@/prisma/db"
import { refresh, revalidatePath } from "next/cache"
import { RoleTypes } from "../types"
import z from "zod"
import { redirect } from "next/navigation"
import { Letters } from "lucide-react"

export async function searchEmployees(query: string) {
    const q = query.trim().toLowerCase()
    if (q.length < 2) return []

    // Same pattern as your EmployeeTableContainer: load, then filter in JS.
    // If your ORM supports a case-insensitive "contains" filter, use it instead.
    const records = await db.orm.public.Employee.include("person").all().toArray()

    return records
        .filter(e => e.person.name.toLowerCase().includes(q))
        .slice(0, 8)
        .map(e => ({ id: e.personId, name: e.person.name }))
}


// OTP feature endpoint
const newPasswordSchema = z.object({
    userId: z.string().nonempty(),
    newPassword: z.string().nonempty(),
    confirmPassword: z.string().nonempty()
})

export async function changePassword(formData: FormData) {

    const parsed = newPasswordSchema.safeParse(Object.fromEntries(formData))
    if (parsed.data == undefined) return {success: "Error", message: "Failed to change password: Try again."}

    const {userId, newPassword, confirmPassword} = parsed.data

    console.log("NEW PASSWORD: " + newPassword)

    if (newPassword !== confirmPassword) 
        return {success: false, message: "Passwords do not match."}
    else {
        try {
            const employee = await db.orm.public.Employee
            .where({personId: Number(userId)})
            .update({password: newPassword, mustChangePassword: false})

            if (employee) {
                return {success: "Success", message: "Password changed successfully."}
            }
            else
                return {success: "Error", message: "Error changing password."}
        }
        catch (error) {
            return {success: "Error", message: "Failed to change password: " + error}
        }
    }
}


export async function editEmployee(formData: FormData) {
    const id = formData.get("employee-id") as string
    const name = formData.get("full-name") as string
    const email = formData.get("email") as string
    const phone = formData.get("phone-num") as string
    const roles = formData.getAll("roles") as RoleTypes


    if (name == null || email == null){
        console.log("Update employee failed: name or email is null")
        return {success: "Error", message: "Update employee failed. Name or email cannot be null."}
    }

    try {
        const person = await db.orm.public.Person
            .where({id: Number(id)})
            .update({
                name: name,
                email: email,
                phone: phone,
            })
        
        const employee = await db.orm.public.Employee
            .where({ personId: Number(id)})
            .update({
                role: roles,
            })
        
        if (employee && person) {
            console.log("Edit employee successful.")
            revalidatePath("/employee-management")
            return {success: "Success", message: "Employee updated successfully."}
        }
        else {
            if(!person) return {success: "Error", message: "Update employee failed. Person not found."}
            if(!employee) return {success: "Error", message: "Update employee failed. Employee not found."}
        }
            
    }
    catch (error) {
        console.log("Update employee failed: ", error)
        return {success: "Error", message: "Failed to update employee."}
    }
}


export async function deleteEmployee(form: FormData) {
    try {
        const raw = form.get("employee-id")
        const id = typeof raw === "string" ? Number.parseInt(raw, 10) : NaN

        if (!Number.isInteger(id)) {
            return { success: false, message: "Invalid employee ID." }
        }

        await db.transaction(async tx => {
            await tx.orm.public.EmployeeAssignment.where({ employeeId: id }).delete()
            // Delete actions clear chiefs/history references and remove participation links.
            await tx.orm.public.Employee.where({ personId: id }).delete()
            await tx.orm.public.Person.where({id: id}).delete()
        })
        revalidatePath("/employee-management")
        return { success: true, message: 'Employee deleted.' }
    } catch { return { success: false, message: 'Could not delete employee. Check the database connection and automatic-deletion migration.' } }
}


// TODO: Only ADMIN should be able to create new employee
export async function createEmployee(formData: FormData) {
    const name = formData.get("full-name") as string
    const email = formData.get("email") as string
    const phone = formData.get("phone-num") as string
    const roles = formData.getAll("roles") as RoleTypes
    const otp = formData.get("otp") as string
    const dob = formData.get("dob") as string

    
    
    if (name == null || email == null){
        console.log("Create employee failed: name or email is null")
        return {success: false, message: "Failed to create employee. Invalid name or email."}
    }
    
    try {
        
        const person = await db.orm.public.Person.create({
            name,
            email,
            phone: phone,
            dob: dob,
            updatedAt: new Date().toISOString(),
        })

        const employee = await db.orm.public.Employee.create({
            personId: person.id,
            password: otp,
            pfpImgUrl: "",
            role: roles,
        })

        // Possibly create employee assignments
        if (!person || !employee) {
            return {success: false, message: "Failed to create employee. Invalid name or email."}
        }


        revalidatePath("/employee-management")
        return { success: true, message: 'Employee created.' }
    } catch(error) { 
        console.log(error)
        return { success: false, message: 'Could not create employee. Check the fields and whether the email is already in use.' } 
    }
}


export async function updateEmployeeRoleAndName(formData: FormData, personId: number) {
    let role: RoleTypes = formData.getAll("role") as RoleTypes
    const name = formData.get("name") as string

    if (!role || !name) {
        return { result: "Error", message: "Role and name are required." }
    }

    try {
        const person = await db.orm.public.Person
            .where({ id: personId })
            .update({ name })
        
        const employee = await db.orm.public.Employee
            .where({ personId })
            .update({ role: role })

        if (person && employee) {
            refresh()
            return { result: "Success", message: "Employee updated successfully." }
        } else {
            return { result: "Error", message: "Failed to update employee. Person or Employee not found." }
        }
    } catch (error) {
        console.error("Error updating employee:", error)
        return { result: "Error", message: "Failed to update employee." }
    }
}
