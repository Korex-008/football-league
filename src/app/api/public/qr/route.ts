import { NextRequest } from "next/server";
import QRCode from "qrcode";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const pathParam = req.nextUrl.searchParams.get("path") || "/";
  // Strictly restrict QR target to internal relative routes so endpoint cannot be abused for phishing redirects
  if (!pathParam.startsWith("/") || pathParam.startsWith("//") || pathParam.length > 200) {
    return new Response("Invalid path parameter", { status: 400 });
  }

  const host = req.headers.get("x-forwarded-host") || req.headers.get("host");
  const proto = req.headers.get("x-forwarded-proto") || "http";
  const base =
    process.env.NEXT_PUBLIC_APP_URL ||
    (host ? `${proto}://${host}` : "http://localhost:3000");

  const fullUrl = `${base.replace(/\/$/, "")}${pathParam}`;

  const svg = await QRCode.toString(fullUrl, {
    type: "svg",
    margin: 2,
    width: 240,
    color: {
      dark: "#0B1120",
      light: "#FFFFFF",
    },
  });

  return new Response(svg, {
    headers: {
      "Content-Type": "image/svg+xml; charset=utf-8",
      "Cache-Control": "public, max-age=3600",
    },
  });
}
