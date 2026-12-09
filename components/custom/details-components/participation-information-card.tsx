"use client"

import { Person, Organization, ORG_TYPES, RELATIONSHIP_TYPES, REGION_TYPES, BRANCH_TYPES, Participation, ParticipationInfo, STATUS_TYPES } from "@/app/types";
import { programParsing, dateParsing, showToast, camelCaseIt } from "@/lib/utils";
import { Card, CardContent, CardTitle } from "../../ui/card";
import { useState } from "react";
import { updateOrganizationOtherInfo, updatePersonOtherInfo } from "@/app/details/actions";
import { Button } from "../../ui/button";
import { Pencil, Save, X } from "lucide-react";
import { Field } from "../../ui/field";
import { Input } from "../../ui/input";
import { CustomSelect } from "../custom-dropdowns";
import { z } from 'zod'
import { updateParticipation, updateParticipation2, updateParticipationInvolvements, updateParticipationOtherInformation } from "@/app/actions/participation";
import { RecordLink } from "@/components/records/record-link";
import { CoordinatorSearch } from "../searches/coordinator-search";
import { PersonSearch } from "../searches/person-search";
import { OrganizationSearch } from "../searches/organization-search";





interface ParticipationInfoCardProps {
    obj: ParticipationInfo
    editPermissions: boolean
}



export function ParticipationInfoCard({obj, editPermissions} : ParticipationInfoCardProps) {
    // Add chiefOf option too
    const [editing, setEditing] = useState(false)


    function handleEdit() {
        setEditing(!editing)
    }

    async function handleSubmit(formData: FormData) {
        let result = null

        result = await updateParticipation2(formData, obj.participation.id)
        
        if (result != null) {
            showToast("Success", result.message as string, result.result as "success" | "error" | "warning" | undefined)
        }
        else showToast("Error", "Update Failed", "error")

        setEditing(!editing)
    }


    if (editing) {
        return (
            <Card className="w-1/2 overflow-visible">
                <CardContent className="overflow-visible">
                    
                    <form action={handleSubmit}  className="flex flex-col gap-2">
                        <CardTitle className="flex flex-row justify-between items-center">
                            <span className="font-bold font-lora">Important Contact Information</span>
                            <div className="flex flex-row mb-2 gap-4">
                                <Button type="submit" size="sm" variant="default2"><Save/></Button>
                                <Button size="sm" variant="destructive" onClick={handleEdit}><X/></Button>
                            </div>
                        </CardTitle>
                        <Field>
                            <CoordinatorSearch/>
                        </Field>
                        <Field>
                            <PersonSearch/>
                        </Field>
                        <Field>
                            <OrganizationSearch/>
                        </Field>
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
                        <CardTitle className="font-bold font-lora">Important Contact Information</CardTitle>
                        {editPermissions && <Button variant={"default2"} size="sm" onClick={() => setEditing(!editing)}><Pencil/></Button>}
                    </div>
                    <p><span className="font-semibold">Coordinator</span> <RecordLink type={"employees"} id={obj.coordinator.id} children={obj.coordinator.name}/></p>
                    <p><span className="font-semibold">Main Contact:</span> <RecordLink type={"contacts"} id={obj.mainContact.id} children={obj.mainContact.name}/></p>
                    <p><span className="font-semibold">Organization:</span> <RecordLink type={"schools"} id={obj.participation.organizationId} children={obj.orgName} /></p>
                </CardContent>
            </Card>
        )    
    }
}


interface ParticipationOtherInfoCardProps {
    obj: Participation,
    editPermissions: boolean
}

export function ParticipationOtherInfoCard({obj, editPermissions} : ParticipationOtherInfoCardProps) {
    // Add chiefOf option too
    const [editing, setEditing] = useState(false)

    // Used to set default values of date input fields
    const toDateInput = (v?: string | null) => (v ? v.slice(0, 10) : "")


    function handleEdit() {
        setEditing(!editing)
    }

    async function handleSubmit(formData: FormData) {
        let result = null

        result = await updateParticipationOtherInformation(formData, obj.id)
        
        if (result != null) {
            showToast("Success", result.message as string, result.result as "success" | "error" | "warning" | undefined)
        }
        else showToast("Error", "Update Failed", "error")

        setEditing(!editing)
    }


    if (editing) {
        return (
            <Card className="w-1/2 overflow-visible">
                <CardContent className="overflow-visible">
                    
                    <form action={handleSubmit}  className="flex flex-col gap-2">
                        <CardTitle className="flex flex-row justify-between items-center">
                            <span className="font-bold font-lora">Other Information</span>
                            <div className="flex flex-row gap-4 mb-2">
                                <Button type="submit" size="sm" variant="default2"><Save/></Button>
                                <Button size="sm" variant="destructive" onClick={handleEdit}><X/></Button>
                            </div>
                        </CardTitle>
                        <Field>
                            <CustomSelect type={STATUS_TYPES} name="status" defVal={obj.status}/>
                        </Field>
                        <Field>
                            <Input 
                                type="date"
                                name="startDate"
                                defaultValue={toDateInput(obj.startDate)}
                            />
                        </Field>
                        <Field>
                            <Input 
                                type="date"
                                name="endDate"
                                defaultValue={toDateInput(obj.endDate)}
                            />
                        </Field>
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
                        <CardTitle className="font-bold font-lora">Other Information</CardTitle>
                        {editPermissions && <Button variant={"default2"} size="sm" onClick={() => setEditing(!editing)}><Pencil/></Button>}
                    </div>
                    <p><span className="font-semibold">Status:</span> {camelCaseIt(obj.status)}</p>
                    <p><span className="font-semibold">Start Date:</span> {dateParsing(obj.startDate)}</p>
                    <p><span className="font-semibold">End Date:</span>{obj.endDate? dateParsing(obj.endDate) : "Not specified."}</p>
                </CardContent>
            </Card>
        )    
    }
}