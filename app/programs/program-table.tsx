import { DataTable } from "@/components/ui/data-table";
import { Program } from "../types";
import { columns } from "@/components/custom/columns/program-columns";




export function ProgramTable({data}: {data: Program[]}) {
    return (
        <DataTable columns={columns} data={data} dataType="programs"/>
    )
}