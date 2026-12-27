import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth/next";
import { authOptions } from "../../auth/[...nextauth]/route";
import { PrismaClient } from "@prisma/client";
import crypto from "crypto";

const prisma = new PrismaClient();
const API_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000";

export async function POST(req: NextRequest) {
  try {
    const session = await getServerSession(authOptions);
    if (!session || !(session.user as any).tenantId) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const tenantId = (session.user as any).tenantId;
    const { roleArn, accountId } = await req.json();

    if (!roleArn || !accountId) {
      return NextResponse.json({ error: "roleArn and accountId are required" }, { status: 400 });
    }

    // Find or create connection for this tenant
    let connection = await prisma.awsConnection.findUnique({
      where: { tenantId }
    });

    if (!connection) {
      // Generate a new secure externalId
      const externalId = crypto.randomBytes(32).toString("hex");
      connection = await prisma.awsConnection.create({
        data: {
          tenantId,
          accountId,
          roleArn,
          externalId,
          status: "PENDING"
        }
      });
    } else {
      // Update existing connection to pending
      connection = await prisma.awsConnection.update({
        where: { tenantId },
        data: {
          accountId,
          roleArn,
          status: "PENDING",
          errorMessage: null
        }
      });
    }

    // Call FastAPI to verify the connection
    const INTERNAL_API_SECRET = process.env.INTERNAL_API_SECRET || "change-me-in-development";
    const verifyRes = await fetch(`${API_URL}/api/aws/verify`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        // Send internal context securely
        "X-Internal-Secret": INTERNAL_API_SECRET,
        "X-Internal-Tenant-Id": tenantId,
      },
      body: JSON.stringify({
        roleArn: connection.roleArn,
        externalId: connection.externalId,
        accountId: connection.accountId,
      })
    });

    if (!verifyRes.ok) {
      const errorData = await verifyRes.json();
      await prisma.awsConnection.update({
        where: { tenantId },
        data: { status: "ERROR", errorMessage: errorData.detail || "Failed to verify connection" }
      });
      return NextResponse.json({ error: errorData.detail || "Failed to verify connection" }, { status: 400 });
    }

    // Success
    connection = await prisma.awsConnection.update({
      where: { tenantId },
      data: { status: "CONNECTED", errorMessage: null }
    });

    return NextResponse.json({ success: true, connection });
  } catch (error: any) {
    console.error("Connect AWS Error:", error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}

export async function GET(req: NextRequest) {
  try {
    const session = await getServerSession(authOptions);
    if (!session || !(session.user as any).tenantId) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const tenantId = (session.user as any).tenantId;
    const connection = await prisma.awsConnection.findUnique({
      where: { tenantId }
    });

    return NextResponse.json({ connection });
  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
