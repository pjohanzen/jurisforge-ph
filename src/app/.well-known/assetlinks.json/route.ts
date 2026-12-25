import { NextResponse } from "next/server";

export const runtime = "nodejs";

export async function GET() {
  const packageName =
    process.env.ANDROID_TWA_PACKAGE?.trim() ||
    process.env.ANDROID_TWA_PACKAGE_NAME?.trim() ||
    "";
  const fingerprintsValue =
    process.env.ANDROID_TWA_SHA256?.trim() ||
    process.env.ANDROID_TWA_SHA256_FINGERPRINTS?.trim() ||
    "";
  const fingerprints = fingerprintsValue
    .split(",")
    .map((fp) => fp.trim())
    .filter(Boolean);

  const payload =
    packageName && fingerprints.length > 0
      ? [
          {
            relation: ["delegate_permission/common.handle_all_urls"],
            target: {
              namespace: "android_app",
              package_name: packageName,
              sha256_cert_fingerprints: fingerprints,
            },
          },
        ]
      : [];

  return NextResponse.json(payload, {
    headers: {
      "Cache-Control": "public, max-age=300",
    },
  });
}
