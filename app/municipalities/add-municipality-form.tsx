"use client"

import { Button } from "@/components/ui/button";
import { Field, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { createMunicipality } from "../actions/municipality";
import { showToast } from "@/lib/utils";
import { DialogClose } from "@/components/ui/dialog";



export function AddMunicipalityForm() {
    async function handleSubmit(formData: FormData) {
        const result = await createMunicipality(formData)
        if (result.result == "Success") showToast(result.result, result.message, "success")
        else showToast(result.result, result.message, "error")
    }
    
    return (
        <form action={handleSubmit} className="flex flex-col gap-8">
            <Field>
                <FieldLabel>Name</FieldLabel>
                <Input 
                    name="name"
                    required
                />
            </Field>
            <Field>
                <FieldLabel>Mayor</FieldLabel>
                <Input 
                    name="mayor"
                    required
                />
            </Field>
            <DialogClose render={<Button variant="default2" type="submit">Submit</Button>}/>
        </form>
    )
}