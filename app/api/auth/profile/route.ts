import { NextRequest, NextResponse } from "next/server";
import { sql } from "@/lib/db";
import jwt from "jsonwebtoken";

export async function GET(request: NextRequest) {
  try {
    const authHeader = request.headers.get("authorization");
    
    // Check 1: Is the header actually there?
    if (!authHeader || !authHeader.startsWith("Bearer ")) {
      return NextResponse.json({ error: "No Bearer token found" }, { status: 401 });
    }

    const token = authHeader.split(" ")[1];

    // Check 2: Verify the secret exists
    if (!process.env.JWT_SECRET) {
      console.error("CRITICAL: JWT_SECRET is missing from .env.local");
      return NextResponse.json({ error: "Server configuration error" }, { status: 500 });
    }

    // Check 3: Verify the token
    const decoded = jwt.verify(token, process.env.JWT_SECRET) as any;

    // Check 4: Find the user (using the ID from the token)
    const users = await sql`
      SELECT id, username, email FROM users WHERE id = ${decoded.userId}
    `;

    if (users.length === 0) {
      return NextResponse.json({ error: "User no longer exists" }, { status: 404 });
    }

    return NextResponse.json({ user: users[0] }, { status: 200 });

  } catch (error: any) {
    console.error("JWT Verification failed:", error.message);
    return NextResponse.json({ error: "Invalid or expired token" }, { status: 401 });
  }
}