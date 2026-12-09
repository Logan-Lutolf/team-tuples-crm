"use client"

import { Person, Organization, ORG_TYPES, RELATIONSHIP_TYPES, REGION_TYPES, BRANCH_TYPES } from "@/app/types";
import { programParsing, dateParsing, showToast, camelCaseIt, displayResult } from "@/lib/utils";
import { Card, CardContent, CardTitle } from "../../ui/card";
import { useState } from "react";
import { updateOrganizationOtherInfo, updatePersonOtherInfo } from "@/app/details/actions";
import { Button } from "../../ui/button";
import { Pencil, Save, X } from "lucide-react";
import { Field } from "../../ui/field";
import { Input } from "../../ui/input";
import { CustomSelect } from "../custom-dropdowns";
import { z } from 'zod'


interface OtherInformationCardProps {
    obj: Person | Organization
    editPermissions: boolean
}



export function OtherInformationCard({obj, editPermissions} : OtherInformationCardProps) {
    // Add chiefOf option too
    const [editing, setEditing] = useState(false)


    function handleEdit() {
        setEditing(!editing)
    }

    async function handleSubmit(formData: FormData) {
        let result = null

        if ("dob" in obj)
            result = await updatePersonOtherInfo(formData, obj.id)
        else if ("relationship" in obj)
            result = await updateOrganizationOtherInfo(formData, obj.id) // only diff is that this has a region 
        
        displayResult(result ?? undefined)

        setEditing(!editing)
    }


    if (editing) {
        return (
            <Card className="w-1/2">
                <CardContent>
                    
                    <form action={handleSubmit}  className="flex flex-col gap-2">
                        <CardTitle className="flex flex-row justify-between items-center">
                        <span className="font-bold font-lora">Other Information</span>
                        <div className="flex flex-row gap-4 mb-2">
                            <Button type="submit" size="sm" variant="default2"><Save/></Button>
                            <Button size="sm" variant="destructive" onClick={handleEdit}><X/></Button>
                        </div>
                        
                    </CardTitle>
                        <Field className="flex flex-row gap-2 justify-start">
                            <CustomSelect name="branch" type={BRANCH_TYPES}/>
                        </Field>
                        {"region" in obj && 
                            <Field>
                                <CustomSelect name="region" type={REGION_TYPES}/>
                            </Field>
                        }
                        <p>Created: {dateParsing(obj.createdAt)}</p>
                        <p>Last Modified: {dateParsing(obj.updatedAt) ?? "Unmodified"}</p>
                    </form>
                </CardContent>
            </Card>
        )    
    }
    else {
        return (
            <Card className="w-1/2">
                <CardContent>
                    <div className="flex flex-row justify-between items-center">
                        <CardTitle className="font-lora font-bold">Other Information</CardTitle>
                        {editPermissions && <Button size="sm" variant="default2" onClick={() => setEditing(!editing)}><Pencil/></Button>}
                    </div>
                    <p><span className="font-semibold">Branch Assigned:</span> {obj.branchName? camelCaseIt(obj.branchName) : "Unknown Branch"}</p>
                    {"region" in obj && <p><span className="font-semibold">Region:</span> {obj.region? camelCaseIt(obj.region) : "Unknown Region"}</p>}
                    <p><span className="font-semibold">Created:</span> {dateParsing(obj.createdAt)}</p>
                    <p><span className="font-semibold">Last Modified:</span> {dateParsing(obj.updatedAt) ?? "Unmodified"}</p>
                </CardContent>
            </Card>
        )    
    }
}