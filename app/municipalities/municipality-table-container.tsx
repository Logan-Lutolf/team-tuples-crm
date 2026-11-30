import { db } from "@/prisma/db";
import { Municipality } from "../types";
import { MunicipalityTable } from "./municipality-table";



export async function MunicipalityTableContainer() {
    var data: Municipality[] = []

    try {
        data = await db.orm.public.Municipality.all().toArray()
    }
    catch (error) {
        console.log(error)
    }

    return (
        <MunicipalityTable data={data} />
    )
}