import { Program } from "@/app/types";
import { NameInfoContainer } from "@/components/custom/details-components/name-info-container";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

interface ProgramDetailsPageProps {
    program: Program
}


export function ProgramDetailsPage({program}: ProgramDetailsPageProps) {
    return (
        <div className="flex flex-col gap-8">
            <NameInfoContainer type={"program"} obj={program} />
        
            <Card>
                <CardHeader>
                    <CardTitle className="font-bold font-lora">Description</CardTitle>
                </CardHeader>
                <CardContent>{program.description}</CardContent>
            </Card>
        
            <p>Will add tables here soon.</p>
        </div>

        
    )
}