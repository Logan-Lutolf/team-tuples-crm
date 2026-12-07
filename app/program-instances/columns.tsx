'use client'
import { RecordLink } from '@/components/records/record-link'

import { createColumnHelper } from "@tanstack/react-table"
import { type DataTableFeatures } from "../../components/ui/data-table-features"
import { Participation } from '../types'
import { Button } from '@/components/ui/button'
import { Trash, X } from 'lucide-react'
import { StudentResult } from './forms/add-theatre-form'
import { camelCaseIt, dateParsing } from '@/lib/utils'
import { PageActionLink } from '@/components/records/page-action-link'
import { DeleteParticipationForm } from './forms/delete-form'
import { Dialog, DialogContent, DialogTrigger } from '@/components/ui/dialog'

type Student = {
    personId?: number
    name: string,
    dob: string,
    org?: string,        // org id as a string, matches what setNewOrg stores
    orgName?: string,    // display only
    email?: string,
    phone?: string,
    guardianEmail: string,
    guardianPhone?: string
}

const columnHelper = createColumnHelper<DataTableFeatures, Participation>()
const columnHelperStudents = createColumnHelper<DataTableFeatures, Student>()

export const columns = columnHelper.columns([
    columnHelper.accessor("name", {
        header: "Name",
        cell: ({ row }) => <RecordLink type="participations" id={row.original.id}>{row.original.name}</RecordLink>,
    }),
    // columnHelper.accessor("organizationId", {
    //     header: "School ID",
    // }),
    columnHelper.accessor("startDate", {
        header: "Start Date",
        cell: ({row}) => dateParsing(row.original.startDate)
    }),
    columnHelper.accessor("endDate", {
        header: "End Date",
        cell: ({row}) => dateParsing(row.original.endDate)
    }),
    columnHelper.accessor("status", {
        header: "Status",
        cell: ({row}) => camelCaseIt(row.original.status)
    }),
    columnHelper.display({
        id: "actions",
        header: "Actions",
        cell: ({ row }) => (
        <div className="flex flex-wrap items-center justify-center gap-2">
            <PageActionLink href={`/details/participations/${row.original.id}`}>
            View details
            </PageActionLink>
            
            <Dialog>
                <DialogTrigger render={<Button variant="destructive"> <Trash/> </Button>}/>
                <DialogContent>
                    <DeleteParticipationForm id={row.original.id} name={row.original.name}/>
                </DialogContent>
            </Dialog>
        </div>
        ),
    }),
])


export const studentColumns = columnHelperStudents.columns([
    columnHelperStudents.accessor("name", {
        header: "Student Name"
    }),
    columnHelperStudents.accessor("dob", {
        header: "Date of Birth",
        cell: ({row}) => dateParsing(row.original.dob) 
    }), 
    columnHelperStudents.accessor("orgName", {
        header: "Organization Name"
    }),
    // columnHelperStudents.display({
    //     id: "actions",
    //     header: "",
    //     cell: ({ row }) => (
    //     <Button
    //         variant="ghost"
    //         size="icon"
    //         aria-label="Remove student"
    //         onClick={() => onDelete(row.original.name)}
    //     >
    //         <X className="h-4 w-4" color="var(--destructive)" />
    //     </Button>
    // ),
    // }),
    
])

export const getStudentCols = (onDelete: (index: number) => void) => columnHelperStudents.columns([
    columnHelperStudents.accessor("name", {
        header: "Student Name",
        size: 50
    }),
    columnHelperStudents.accessor("orgName", {
        header: "Organization Name",
        size: 50
    }),
    columnHelperStudents.accessor("dob", {
        header: "Date of Birth",
        size: 20
    }),
    columnHelperStudents.display({
    id: "actions",
    size: 10,
    header: "",
    cell: ({ row }) => (
        <Button
            variant="ghost"
            size="icon"
            aria-label="Remove student"
            onClick={() => onDelete(row.index)}
        >
            <X className="h-4 w-4" color="var(--destructive)" />
        </Button>
    ),
    }),
])