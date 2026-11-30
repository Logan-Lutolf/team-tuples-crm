"use client"

import { Button } from "@/components/ui/button";
import { changePassword } from "../actions/employee";
import { Field, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { showToast } from "@/lib/utils";
import { redirect } from "next/navigation";




export function OtpForm({employeeId}: {employeeId: number}) {
    async function handleSubmit(formData: FormData) {
        const result = await changePassword(formData)
        
        if (result.success === "Success"){
            showToast("Success", result.message, "success")
            redirect("/dashboard")
        } 
        else showToast("Error", result.message, "error")
    }
    
    return (    
            <form action={handleSubmit} className="flex flex-col gap-4 w-full">
                <Field>
                    <Input hidden value={employeeId} name="userId"/>
                </Field>
                <Field>
                    <FieldLabel>Enter a new password: </FieldLabel>
                    <Input 
                        name="newPassword"
                        type="password"
                    />
                </Field>
                <Field>
                    <FieldLabel>Confirm new password:</FieldLabel>
                    <Input 
                        name="confirmPassword"
                        type="password"
                    />
                </Field>
                <Button type="submit">Submit</Button>
            </form>
    )
}