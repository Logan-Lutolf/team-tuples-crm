// app/api/env-check/route.ts  (delete after debugging)
export function GET() {
  return Response.json({
    VERCEL_ENV: process.env.VERCEL_ENV,
    S3_BUCKET: !!process.env.S3_BUCKET,
    S3_REGION: process.env.S3_REGION ?? null,
    S3_ACCESS_KEY_ID: process.env.S3_ACCESS_KEY_ID?.slice(0, 4) ?? null, // e.g. "AKIA"
    S3_SECRET_ACCESS_KEY: !!process.env.S3_SECRET_ACCESS_KEY,
  });
}