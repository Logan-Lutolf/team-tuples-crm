'use client'
import { RecordLink } from '@/components/records/record-link'

import { createColumnHelper } from "@tanstack/react-table"
import { type DataTableFeatures } from "../../../components/ui/data-table-features"
import { Badge } from "@/components/ui/badge"
import { Avatar, AvatarImage, AvatarFallback } from "@/components/ui/avatar"
import { camelCaseIt, nameInitials } from "@/lib/utils"
import { EmployeePerson } from '@/app/types'
import { PageActionLink } from '@/components/records/page-action-link'
import { Trash } from 'lucide-react'
import { Dialog, DialogContent, DialogTrigger } from '@/components/ui/dialog'
import { DeleteEmployeeForm } from '../forms/delete-form'
import { Button } from '@/components/ui/button'


const columnHelper = createColumnHelper<DataTableFeatures, EmployeePerson>()

export const columns = columnHelper.columns([
    columnHelper.display({
        id: "pfp",
        cell: ({ row }) => {
            return (
                <Avatar>
                    <AvatarImage src={row.original.employee.pfpImgUrl} />
                    <AvatarFallback>{nameInitials(String(row.original.person.name))}</AvatarFallback>
                </Avatar>
            )
        },
    }),
    columnHelper.accessor("person.name", {
        id: "name",
        header: "Name",
        cell: ({ row }) => <RecordLink type="employees" id={row.original.person.id}>{row.original.person.name}</RecordLink>,
    }),
    columnHelper.accessor("person.email", {
        header: "Email",
    }),
    columnHelper.accessor("employee.role", {
        header: "Roles",
        cell: ({ row }) => {
            return (
                
                <div className="flex flex-wrap justify-center gap-1">
                    {row.original.employee.role.map(role => <span key={role}  className="bg-sage text-primary px-2 py-0.5 text-sm">{camelCaseIt(role)}</span>)}
                </div>

            )
        }
    }),
    columnHelper.display({
    id: "actions",
    header: "Actions",
    cell: ({ row }) => (
        <div className="flex flex-wrap items-center justify-center gap-2">
            <PageActionLink href={`/details/employees/${row.original.person.id}`}>
                View details
            </PageActionLink>
            <Dialog>
                <DialogTrigger render={<Button variant="destructive"><Trash/></Button>}/>
                <DialogContent>
                    <DeleteEmployeeForm employeeId={row.original.person.id} employeeName={row.original.person.name} onSuccess={() => {}}/>
                </DialogContent>
            </Dialog>
        </div>
        ),
    }),
])
