import { DataTable } from "@/components/ui/data-table";
import { Municipality } from "../types";
import { columns } from "@/components/custom/columns/municipality-columns";


export function MunicipalityTable({data}: {data: Municipality[]}) {
    return (
        <DataTable columns={columns} data={data} />
    )
}