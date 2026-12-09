import { Municipality, Program } from "@/app/types";
import { columns } from "@/components/custom/columns/program-columns";
import { NameInfoContainer } from "@/components/custom/details-components/name-info-container";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { DataTable } from "@/components/ui/data-table";
import { User } from "lucide-react";

interface MunicipalityDetailsPageProps {
    municipality: Municipality,
    programs: Program[]
}

export async function MunicipalityDetailsPage({municipality, programs}: MunicipalityDetailsPageProps) {
    
    
    return (
        <div className="flex flex-col gap-8">
            <NameInfoContainer type={"municipality"} obj={municipality} />

            <Card>
                <CardContent>
                    <p className="flex flex-row gap-2 items-center"><User size={15}/> {"Mayor: " + municipality.mayor}</p>
                </CardContent>
            </Card>

            <Card>
                <CardHeader>
                    <CardTitle className="font-bold font-lora">Programs</CardTitle>
                </CardHeader>
                <CardContent>
                    <DataTable columns={columns} data={programs} visibleRows={8} paginationEnabled={false}/>
                </CardContent>
            </Card>
        </div>
    )
}