"use client"

import { Dialog, BigDialogContent, DialogTrigger, DialogClose } from "@/components/ui/dialog";
import { Field, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { useMemo, useState } from "react";
import { showToast } from "@/lib/utils";
import { CoordinatorSearch } from "@/components/custom/searches/coordinator-search";
import { PersonSearch } from "@/components/custom/searches/person-search";
import { OrganizationSearch } from "@/components/custom/searches/organization-search";
import { StudentSearch } from "@/components/custom/searches/student-search";
import { Minus, Plus } from "lucide-react";
import { DataTable } from "@/components/ui/data-table";
import { getStudentCols } from "../columns";
import { Textarea } from "@/components/ui/textarea";
import { Drawer, DrawerContent, DrawerHeader, DrawerTitle, DrawerDescription } from "@/components/ui/drawer";
import { Sheet, SheetClose, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { createParticipation } from "@/app/actions/participation";
import { set } from "zod";
import AttachmentList from "./attachment-list";

export type StudentResult = Required<Pick<Student, "name" | "dob" | "email" | "phone" | "guardianEmail" | "guardianPhone">> & {
    id: number
    orgId: string
    orgName: string
}

type Student = {
    personId?: number
    name: string,
    dob: string,
    org?: string,        // org id as a string, matches what setNewOrg stores
    orgName?: string,    // display only
    email?: string,
    phone?: string,
    guardianEmail: string,
    guardianPhone?: string,
}


export function AddSoonForm() {
    const [open, setOpen] = useState(false)
    const [createNew, setCreateNew] = useState(false)
    const [students, setStudents] = useState<Student[]>([])
    const [attachments, setAttachments] = useState<File[]>([])

    // Could probably optimize this
    const [newName, setNewName] = useState("")
    const [newDob, setNewDob] = useState("")
    const [newEmail, setNewEmail] = useState("")
    const [newPhone, setNewPhone] = useState("")
    const [newGEmail, setNewGEmail] = useState("")
    const [newGPhone, setNewGPhone] = useState("")
    const [newOrg, setNewOrg] = useState("")

    const cols = useMemo(
            () => getStudentCols((index) =>
                setStudents(prev => prev.filter((_, i) => i !== index))
            ),
            [setStudents])


    function submitNewStudent() {
        setStudents(prev => [...prev, {
            name: newName,
            dob: newDob,
            org: newOrg,
            email: newEmail,
            phone: newPhone,
            guardianEmail: newGEmail,
            guardianPhone: newGPhone,
        }])

        setNewName("")
        setNewDob("")
        setNewEmail("")
        setNewPhone("")
        setNewGEmail("")
        setNewGPhone("")
        setNewOrg("")
    }

    async function handleSubmit(formData: FormData) {
        const result = await createParticipation(formData, "MEMORY_OF_NATIONS_THEATRE",attachments)

        if (result.result == "Success") {
            setOpen(false)
            showToast(result.result, result.message, "success")
        }
        else showToast(result.result, result.message, "error")
    }

    function addExistingStudent(s: StudentResult) {
    setStudents((prev) =>
        prev.some((p) => p.personId === s.id)
            ? prev
            : [...prev, {
                personId: s.id,
                name: s.name,
                dob: s.dob,
                org: s.orgId,
                orgName: s.orgName,
                email: s.email,
                phone: s.phone,
                guardianEmail: s.guardianEmail,
                guardianPhone: s.guardianPhone,
            }]
        )
    }

    return (
        <Dialog>
            <DialogTrigger render={<Button variant="default2" onClick={() => setOpen(true)}>Add Participation</Button>} />
            <BigDialogContent className="flex flex-col gap-4 max-h-[90vh] max-w-[110vh]">
                <form className="p-5" action={handleSubmit}>
                    <div className="grid grid-cols-2 gap-4">
                        {/* Instance name, teacher, coordinator */}
                        <FieldGroup className="gap-2">
                            <Field><Input name="students" value={JSON.stringify(students)} hidden/></Field>

                            <Field className="flex flex-row gap-2" orientation={"horizontal"}>
                                <FieldLabel className="w-1/4">Name: </FieldLabel>
                                <Input 
                                    name="name"
                                    type="text"
                                    className="w-3/4"
                                />
                            </Field>
                            <Field className="flex flex-row gap-2" orientation={"horizontal"}>
                                <FieldLabel className="w-1/4">Contact: </FieldLabel> 
                                <div className="w-3/4">
                                    <PersonSearch />
                                </div>
                            </Field>
                            <Field className="flex flex-row gap-2" orientation={"horizontal"}>
                                <FieldLabel className="w-1/4">Coordinator: </FieldLabel>
                                <div className="w-3/4">
                                    <CoordinatorSearch/>
                                </div>
                            </Field>
                        </FieldGroup>

                        {/* Start date, end date, and main organization? */}
                        <FieldGroup className="gap-2">
                            <Field className="flex flex-row gap-2" orientation={"horizontal"}>
                                <FieldLabel className="w-1/4">Start Date: </FieldLabel>
                                <Input 
                                    name="startDate"
                                    type="date"
                                    required
                                    className="w-3/4"
                                />
                            </Field>
                            <Field className="flex flex-row gap-2" orientation={"horizontal"}>
                                <FieldLabel className="w-1/4">End Date: </FieldLabel>
                                <Input 
                                    name="endDate"
                                    type="date"
                                    required
                                    className="w-3/4"
                                />
                            </Field>
                            <Field className="flex flex-row gap-2" orientation={"horizontal"}>
                                <FieldLabel className="w-1/4">Org: </FieldLabel>
                                <div className="w-3/4">
                                    <OrganizationSearch />
                                </div>
                            </Field>
                        </FieldGroup>
                    </div>

                    <div className="flex flex-col gap-4 mt-8">
                        <div className="flex flex-row gap-2 justify-end">
                            {/* <StudentSearch onAdd={addExistingStudent}/> */}
                            
                            
                            <Button variant="default2" type="button" className="cursor-pointer" onClick={() => setCreateNew(true)}><Plus/> Create New Student</Button>
                        </div>
                        <DataTable columns={cols} data={students} paginationEnabled={false} visibleRows={3} searchEnabled={false} visibilityEnabled={false}/>
                    </div>
                    
                    <div className="flex flex-row gap-4 mt-4">
                        <Field className="mt-4 w-1/3">
                            <FieldLabel>Notes</FieldLabel>
                            <Textarea name="notes"/>
                        </Field>

                        <div className="mt-4 w-2/3 flex flex-col gap-2">
                            <div className="flex flex-row gap-2 justify-between items-center">
                                <FieldLabel>Attachments</FieldLabel>
                                <div className="flex flex-row gap-2 justify-end items-center">

                                
                                <Input
                                    className="w-1/3"
                                    name="attachment"
                                    type="file"
                                    placeholder="Choose File" // figure out how to modify this
                                    // onChange={(e) => e.currentTarget.form?.requestSubmit()}
                                />
                                <Button variant="default2" type="button" className="cursor-pointer" onClick={() => {
                                    const fileInput = document.querySelector<HTMLInputElement>('input[name="attachment"]')
                                    if (fileInput?.files && fileInput.files.length > 0) {
                                        setAttachments(prev => [...prev, fileInput.files![0]])
                                        fileInput.value = "" // reset the input so the same file can be added again if needed
                                    }
                                }}><Plus/> Add</Button>
                                </div>
                            </div>
                            <div className="flex flex-row gap-2 justify-evenly items-center">
                            </div>
                            
                            <AttachmentList attachments={attachments} onRemove={(index) => {
                                setAttachments(prev => prev.filter((_, i) => i !== index))
                            }} />
                        </div>
                        

                    </div>
                    

                    <div className=" flex flex-row mt-4 justify-end">
                        <DialogClose render={<Button className="w-1/5 cursor-pointer" variant="default2" type="submit">Submit</Button>}></DialogClose>
                    </div>
                    
                    
                    
                </form>



                <Sheet open={createNew}>
                    <SheetContent className="">
                        <SheetHeader className="mt-2">
                            <SheetTitle>Create New Student</SheetTitle>
                            <SheetDescription>This will automatically create a new student in the list below, as well as the database.</SheetDescription>
                        </SheetHeader>

                        <FieldGroup className="flex flex-col gap-2 px-4">
                            <Field>
                                <FieldLabel>Student Name:</FieldLabel>
                                <Input 
                                    value={newName}
                                    onChange={(e) => setNewName(e.target.value)}
                                    type="text"
                                    required
                                />
                            </Field>
                            <Field>
                                <FieldLabel>Date of Birth:</FieldLabel>
                                <Input 
                                    value={newDob}
                                    onChange={(e) => setNewDob(e.target.value)}
                                    type="date"
                                    required
                                />
                            </Field>
                            <Field>
                                <FieldLabel>Organization:</FieldLabel>
                                <OrganizationSearch setNewOrg={setNewOrg}/>
                            </Field>
                            <Field>
                                <FieldLabel>Email:</FieldLabel>
                                <Input 
                                    value={newEmail}
                                    onChange={(e) => setNewEmail(e.target.value)}
                                    type="text"
                                />
                            </Field>
                            <Field>
                                <FieldLabel>Phone:</FieldLabel>
                                <Input 
                                    value={newPhone}
                                    type="text"
                                    onChange={(e) => setNewPhone(e.target.value)}
                                />
                            </Field>
                            <Field>
                                <FieldLabel>Guardian Email:</FieldLabel>
                                <Input 
                                    value={newGEmail}
                                    type="text"
                                    onChange={(e) => setNewGEmail(e.target.value)}
                                    required
                                />
                            </Field>
                            <Field>
                                <FieldLabel>Guardian Phone:</FieldLabel>
                                <Input 
                                    value={newGPhone}
                                    type="text"
                                    onChange={(e) => setNewGPhone(e.target.value)}
                                />
                            </Field>
                        </FieldGroup>
                        <div className="flex flex-row gap-4 justify-end pr-4">
                            <Button onClick={() => setCreateNew(false)}>Cancel</Button>
                            <Button variant="default2" onClick={() => {setCreateNew(false); submitNewStudent()}}>Submit</Button>
                        </div>
                    </SheetContent>
                </Sheet>
            </BigDialogContent>
        </Dialog>
    )
}