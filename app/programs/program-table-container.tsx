import { db } from "@/prisma/db";
import { ProgramTable } from "./program-table";
import { Program } from "../types";



export async function ProgramTableContainer() {
    let data: Program[] = []
    try {
        data = await db.orm.public.Program.all().toArray()
    }
    catch (error) {
        console.log(error)
    }

    return (
        <ProgramTable data={data}/>
    )
}