import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth/next";
import { authOptions } from "../../auth/[...nextauth]/route";
import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();
const API_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000";

export async function GET(req: NextRequest) {
  try {
    const session = await getServerSession(authOptions);
    if (!session || !(session.user as any).tenantId) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const tenantId = (session.user as any).tenantId;
    const connection = await prisma.awsConnection.findUnique({
      where: { tenantId, status: "CONNECTED" }
    });

    if (!connection) {
       return NextResponse.json({ error: "No active AWS connection found for this tenant." }, { status: 404 });
    }

    // Call FastAPI with tenant context
    const INTERNAL_API_SECRET = process.env.INTERNAL_API_SECRET || "change-me-in-development";
    const res = await fetch(`${API_URL}/api/costs`, {
      method: "GET",
      headers: {
        "X-Internal-Secret": INTERNAL_API_SECRET,
        "X-Internal-Tenant-Id": tenantId,
        "X-Role-Arn": connection.roleArn,
        "X-External-Id": connection.externalId,
        "X-Account-Id": connection.accountId,
      },
      cache: "no-store",
    });

    if (!res.ok) {
      const errorData = await res.json();
      return NextResponse.json({ error: errorData.detail || "Failed to fetch costs" }, { status: res.status });
    }

    const data = await res.json();
    return NextResponse.json(data);
  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
