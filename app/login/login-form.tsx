"use client"

import { useActionState } from "react";
import { login } from "../actions/login";
import { Field, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";

export function LoginForm() {
    const [state, loginAction] = useActionState(login, undefined);

    return (
        <div className="flex flex-col justify-start w-full h-full bg-(--yellowish) rounded-none p-2 relative">
            <h3 className="font-light px-4 py-2 font-dm-sans text-3xl tracking-widest">LOGIN</h3>
            <form action={loginAction} className="flex flex-col gap-3 p-4 font-lora">
                {state === "Email or password is incorrect." && <span className="text-destructive">Email or password is incorrect.</span>}
                <Field>
                    <FieldLabel className="font-semibold text-lg italic">Email</FieldLabel>
                    <Input type="email" name="email" required className="bg-white rounded-none"/>
                </Field>

                <Field className="mt-3">
                    <FieldLabel className="font-semibold text-lg italic">Password</FieldLabel>
                    <Input type="password" name="password" required className="bg-white rounded-none"/>
                </Field>

                <div className="flex flex-row justify-end">
                    <div className="relative">
                        <div className="absolute inset-0 translate-x-1 translate-y-1 bg-black" />
                        <Button variant="default" type="submit" className="relative px-8 cursor-pointer rounded-none hover:-translate-x-0.5 hover:-translate-y-0.5 hover:opacity-100 opacity-100 transition">Submit</Button>
                    </div>
                </div>

                

                
            </form>
        </div>
    )
}



