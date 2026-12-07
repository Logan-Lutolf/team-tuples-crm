"use server"

import { S3Client, PutObjectCommand } from "@aws-sdk/client-s3";
import crypto from "crypto";
import { db } from "@/prisma/db";
import { getUserId } from "@/lib/auth";

// Keep these in sync with next.config.ts (serverActions.bodySizeLimit).
// Vercel caps request bodies at ~4.5 MB, so larger files need presigned URLs.
const MAX_FILE_SIZE = 4 * 1024 * 1024;
const ALLOWED_TYPES = new Set([
  "application/pdf",
  "image/png",
  "image/jpeg",
  "image/webp",
  "text/plain",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
]);

// not exported
const s3 = new S3Client({
  region: process.env.S3_REGION ?? "us-east-2", // "auto" for Tigris (t3.storage.dev)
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
    if (!process.env.S3_ACCESS_KEY_ID || !process.env.S3_SECRET_ACCESS_KEY) {
      throw new Error("S3 credentials are not set in this environment");
    }

    // Exported server actions are public endpoints: require a logged-in user.
    const currentUser = await getUserId();
    if (!currentUser) return { ok: false as const, error: "Unauthorized" };

    if (file.size > MAX_FILE_SIZE) {
      return { ok: false as const, error: `${file.name} is too large (max 4 MB)` };
    }
    if (!ALLOWED_TYPES.has(file.type)) {
      return { ok: false as const, error: `${file.name} has an unsupported file type` };
    }

    const safeName = file.name.replace(/[^\w.\-]+/g, "_");
    const key = `uploads/${crypto.randomUUID()}-${safeName}`;

    await s3.send(new PutObjectCommand({
      Bucket: bucket,
      Key: key,
      Body: Buffer.from(await file.arrayBuffer()),
      ContentType: file.type,
    }));

    await db.orm.public.File.create({
      key,
      name: file.name,
      // webkitRelativePath is always empty for server-side File objects
      path: file.webkitRelativePath || "",
      size: file.size,
      type: file.type,
      participationId,
      uploadedById: currentUser,
    });

    return { ok: true as const, key };
  } catch (e) {
    console.error("uploadFile failed:", e);
    return { ok: false as const, error: "Upload failed" };
  }
}












// "use server"

// import { S3Client, PutObjectCommand } from "@aws-sdk/client-s3";
// import crypto from "crypto";
// import { db } from "@/prisma/db";
// import { getUserId } from "@/lib/auth";

// // not exported
// const s3 = new S3Client({
//   region: process.env.S3_REGION ?? "us-east-2",
//   ...(process.env.S3_ENDPOINT ? { endpoint: process.env.S3_ENDPOINT } : {}),
//   credentials: {
//     accessKeyId: process.env.S3_ACCESS_KEY_ID ?? "",
//     secretAccessKey: process.env.S3_SECRET_ACCESS_KEY ?? "",
//   },
// });

// export async function uploadFile(file: File, participationId: number) {
//   try {
//     const bucket = process.env.S3_BUCKET;
//     if (!bucket) throw new Error("S3_BUCKET is not set");

//     const safeName = file.name.replace(/[^\w.\-]+/g, "_");
//     const key = `uploads/${crypto.randomUUID()}-${safeName}`;
//     const currentUser = await getUserId();

//     await s3.send(new PutObjectCommand({
//       Bucket: bucket,
//       Key: key,
//       Body: Buffer.from(await file.arrayBuffer()),
//       ContentType: file.type,
//     }));

//     await db.orm.public.File.create({
//       key,
//       name: file.name,
//       path: file.webkitRelativePath,
//       size: file.size,
//       type: file.type,
//       participationId,
//       uploadedById: currentUser ?? -1,
//     });

//     return { ok: true as const, key };
//   } catch (e) {
//     console.error("uploadFile failed:", e);
//     return { ok: false as const, error: "Upload failed" };
//   }
// }