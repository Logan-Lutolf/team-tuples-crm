"use server"

import { NextResponse } from "next/server";
import { S3Client, PutObjectCommand, GetObjectCommand } from "@aws-sdk/client-s3";
import crypto from "crypto";
import { db } from "@/prisma/db";
import { getUserId } from "@/lib/auth";

export const s3 = new S3Client({
    region: "us-east-2",
    endpoint: process.env.S3_ENDPOINT,
    credentials: {
        accessKeyId: process.env.S3_ACCESS_KEY_ID!,
        secretAccessKey: process.env.S3_SECRET_ACCESS_KEY!,
    },
});
const BUCKET = "amzn-s3-crm-imgs-089475198541-us-east-2-an";




export async function POST(file: File, participationId: number) {
    const key = `uploads/${crypto.randomUUID()}-${file.name}`;
    const currentUser = await getUserId();
    console.log("uploading file to S3 with key:", key);
    const result = await s3.send(new PutObjectCommand({
        Bucket: BUCKET,
        Key: key,
        Body: Buffer.from(await file.arrayBuffer()),
        ContentType: file.type, 
    }));
    console.log("file uploaded to S3 with key:", key);

    const dbFile = await db.orm.public.File.create({
        key: key,
        name: file.name,
        path: file.webkitRelativePath,
        size: file.size,
        type: file.type,
        participationId: participationId,
        uploadedById: currentUser ?? -1, // Might want to change this null handling later
    });

    if (!dbFile) {
        console.error("Failed to create file record in database for key:", key);
        return { result: "Error", message: "Failed to create file record in database." };
    }
    else console.log("file record created in database for key:", key);

    return result;
}

// export async function GET(key: string) {
//     const dbFile = await db.orm.public.File.where({ key }).first();
//     if (!dbFile) {
//         console.error("File not found in database for key:", key);
//         return { result: "Error", message: "File not found in database." };
//     }
    
//     const result = await s3.send(new GetObjectCommand({
//         Bucket: BUCKET,
//         Key: key,
//     }));

//     if (!result.$metadata.httpStatusCode || result.$metadata.httpStatusCode !== 200) {
//         console.error("Failed to retrieve file from S3 for key:", key);
//         return { result: "Error", message: "Failed to retrieve file from S3." };
//     }
//     return result;
// }