import { Participation } from "@/app/types";
import { DataTable } from "@/components/ui/data-table";
import { columns } from "../columns";
import { AddSoonForm } from "../forms/add-seminar-form";



export function SeminarTab({data}: {data: Participation[]}) {
    return (
        <div className="flex flex-col gap-4 mt-4">
            <div className="flex flex-row justify-end">
                
                <AddSoonForm/>
            </div>
            
            <DataTable columns={columns} data={data} dataType="seminar and workshop participations"/>
        </div>
    )
}