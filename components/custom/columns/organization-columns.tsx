'use client'
import { createColumnHelper } from "@tanstack/react-table"
import { type DataTableFeatures } from "../../ui/data-table-features"
import { Organization, PersonWithRole } from '@/app/types'
import { Trash } from 'lucide-react'                         
import { PageActionLink } from '@/components/records/page-action-link'           
import { camelCaseIt } from "@/lib/utils"

const columnHelper = createColumnHelper<DataTableFeatures, Organization>()

export const columns = columnHelper.columns([
    columnHelper.accessor("name", {
        header: "Name",
        cell: ({ row }) => (
            <span className="font-medium text-foreground">
                {camelCaseIt(row.original.name ?? "Unknown Name")}
            </span>
        ),
    }),
    columnHelper.accessor("email", {
        header: "Email",
        cell: ({ row }) => (
            <span className="text-muted-foreground">{row.original.email}</span>
        ),
    }),
    columnHelper.accessor("phone", {
        header: "Phone",
        cell: ({ row }) => (
            <span className="text-muted-foreground tabular-nums">{row.original.phone}</span>
        ),
    }),
    columnHelper.accessor("region", {
        header: "Region",
        cell: ({ row }) => <span className="text-muted-foreground">{camelCaseIt(row.original.region ?? "Unknown Region")}</span>,
    }),
    columnHelper.accessor("branchName", {
        header: "Branch Assigned",
        cell: ({ row }) =>
            row.original.branchName ? (
                <span className="bg-sage text-primary px-2 py-0.5 text-sm">
                    {camelCaseIt(row.original.branchName)}
                </span>
            ) : (
                <span className="text-muted-foreground italic">Unassigned</span>
            ),
    }),
    columnHelper.display({
        id: "actions",
        header: "Actions",
        cell: ({ row }) => (
            <div className="flex flex-wrap items-center gap-3">
                <PageActionLink href={`/details/schools/${row.original.id}`}>
                    View details
                </PageActionLink>
                <PageActionLink
                    href={`/details/schools/${row.original.id}/delete`}
                    destructive
                >
                    <Trash />
                </PageActionLink>
            </div>
        ),
    }),
])