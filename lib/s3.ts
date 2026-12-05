"use server"

import { S3Client, PutObjectCommand } from "@aws-sdk/client-s3";
import crypto from "crypto";
import { db } from "@/prisma/db";
import { getUserId } from "@/lib/auth";

// not exported
const s3 = new S3Client({
  region: process.env.S3_REGION ?? "us-east-2",
  ...(process.env.S3_ENDPOINT ? { endpoint: process.env.S3_ENDPOINT } : {}),
  credentials: {
    accessKeyId: process.env.S3_ACCESS_KEY_ID ?? "",
    secretAccessKey: process.env.S3_SECRET_ACCESS_KEY ?? "",
  },
});

export async function uploadFile(file: File, participationId: number) {
  try {
    const bucket = process.env.S3_BUCKET;
    if (!bucket) throw new Error("S3_BUCKET is not set");

    const safeName = file.name.replace(/[^\w.\-]+/g, "_");
    const key = `uploads/${crypto.randomUUID()}-${safeName}`;
    const currentUser = await getUserId();

    await s3.send(new PutObjectCommand({
      Bucket: bucket,
      Key: key,
      Body: Buffer.from(await file.arrayBuffer()),
      ContentType: file.type,
    }));

    await db.orm.public.File.create({
      key,
      name: file.name,
      path: file.webkitRelativePath,
      size: file.size,
      type: file.type,
      participationId,
      uploadedById: currentUser ?? -1,
    });

    return { ok: true as const, key };
  } catch (e) {
    console.error("uploadFile failed:", e);
    return { ok: false as const, error: "Upload failed" };
  }
}