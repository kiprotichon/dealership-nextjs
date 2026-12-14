
import { NextRequest } from "next/server";

export function verifySameOrigin(req: NextRequest): boolean {
  const origin = req.headers.get("origin");

  if (!origin) {
    return false;
  }

  try {
    const requestUrl = new URL(req.url);
    const requestOrigin = requestUrl.origin;
    const suppliedOrigin = new URL(origin).origin;

    return suppliedOrigin === requestOrigin;
  } catch {
    return false;
  }
}

