'use client'
import { createColumnHelper } from "@tanstack/react-table"
import { type DataTableFeatures } from "../../ui/data-table-features"
import { Trash } from 'lucide-react'                         
import { PageActionLink } from '@/components/records/page-action-link'           
import { camelCaseIt } from "@/lib/utils"
import { Municipality } from "@/app/types"

const columnHelper = createColumnHelper<DataTableFeatures, Municipality>()

export const columns = columnHelper.columns([
    columnHelper.accessor("name", {
        header: "Name",
        cell: ({row}) => {return camelCaseIt(row.original.name ?? "Unknown Name")}
    }),
    columnHelper.accessor("mayor", {
        header: "Mayor"
    }),
    columnHelper.display({
        id: "actions",
        header: "Actions",
        cell: ({ row }) => (
        <div className="flex flex-wrap items-center justify-center gap-2">
            <PageActionLink href={`/details/municipalities/${row.original.id}`}>
            View details
            </PageActionLink>
            <PageActionLink
            href={`/details/municipalities/${row.original.id}/delete`}
            destructive
            >
            <Trash />
            </PageActionLink>
        </div>
        ),
    }),
])