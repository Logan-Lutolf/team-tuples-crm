import { GetObjectCommand, S3Client } from "@aws-sdk/client-s3"
import { getUserId } from "@/lib/auth"
import { db } from "@/prisma/db"

const s3 = new S3Client({ region: "us-east-2" });
const BUCKET = "amzn-s3-crm-imgs-089475198541-us-east-2-an";


export async function GET(
    _req: Request,
    { params }: { params: Promise<{ id: string }> }
) {
    try {
        const userId = await getUserId() // inside the handler, per request
        if (!userId) return new Response("Unauthorized", { status: 401 })

        const { id } = await params
        const file = await db.orm.public.File.where({ id: Number(id) }).first()
        if (!file) return new Response("Not found", { status: 404 })

        const obj = await s3.send(new GetObjectCommand({ Bucket: BUCKET, Key: file.key }))
        if (!obj.Body) return new Response("Not found", { status: 404 })

        return new Response(obj.Body.transformToWebStream(), {
            headers: {
                "Content-Type": file.type,
                "Content-Disposition": `inline; filename*=UTF-8''${encodeURIComponent(file.name)}`,
            },
        })
    } catch (error) {
        return new Response("Failed to fetch file:" + error, { status: 500 },)
    }
}