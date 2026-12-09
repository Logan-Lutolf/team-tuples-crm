"use client"

import { Button } from "@/components/ui/button";
import { DialogClose } from "@/components/ui/dialog";
import { Field, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { showToast } from "@/lib/utils";
import { createProgram } from "../actions/program";




export function AddProgramForm() {
    async function handleSubmit(formData: FormData) {
        const result = await createProgram(formData)

        if(result.result == "Success") showToast(result.result, result.message, "success")
        else showToast(result.result, result.message, "error")
    }

    return (
        <form action={handleSubmit} className="flex flex-col gap-4">
            <Field>
                <FieldLabel>Name</FieldLabel>
                <Input 
                    name="name"
                    required
                />
            </Field>
            <Field>
                <FieldLabel>Description</FieldLabel>
                <Textarea
                    name="description"
                />
            </Field>
            <DialogClose render={<Button variant={"default2"} type="submit">Submit</Button>}/>
        </form>
    )
}