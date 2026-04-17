import { NextRequest, NextResponse } from "next/server";
import { sql } from "@/lib/db";
import { verifyToken, validateEmail, validateUsername } from "@/lib/auth";

export async function PUT(request: NextRequest) {
  try {
    const authHeader = request.headers.get("authorization");
    if (!authHeader || !authHeader.startsWith("Bearer ")) {
      return NextResponse.json(
        { error: "Authorization required" },
        { status: 401 }
      );
    }

    const token = authHeader.split(" ")[1];
    const decoded = verifyToken(token);

    if (!decoded) {
      return NextResponse.json(
        { error: "Invalid or expired token" },
        { status: 401 }
      );
    }

    const body = await request.json();
    const { username, email } = body;

    // Validate username if provided
    if (username) {
      const usernameValidation = validateUsername(username);
      if (!usernameValidation.valid) {
        return NextResponse.json(
          { error: usernameValidation.message },
          { status: 400 }
        );
      }

      // Check if username is taken by another user
      const existingUsername = await sql`
        SELECT id FROM users WHERE username = ${username} AND id != ${decoded.userId}
      `;
      if (existingUsername.length > 0) {
        return NextResponse.json(
          { error: "Username is already taken" },
          { status: 409 }
        );
      }
    }

    // Validate email if provided
    if (email) {
      if (!validateEmail(email)) {
        return NextResponse.json(
          { error: "Invalid email format" },
          { status: 400 }
        );
      }

      // Check if email is taken by another user
      const existingEmail = await sql`
        SELECT id FROM users WHERE email = ${email} AND id != ${decoded.userId}
      `;
      if (existingEmail.length > 0) {
        return NextResponse.json(
          { error: "Email is already taken" },
          { status: 409 }
        );
      }
    }

    // Update user
    const updatedUser = await sql`
      UPDATE users 
      SET 
        username = COALESCE(${username}, username),
        email = COALESCE(${email}, email),
        updated_at = CURRENT_TIMESTAMP
      WHERE id = ${decoded.userId}
      RETURNING id, username, email, created_at, updated_at
    `;

    if (updatedUser.length === 0) {
      return NextResponse.json(
        { error: "User not found" },
        { status: 404 }
      );
    }

    return NextResponse.json({
      message: "Profile updated successfully",
      user: {
        id: updatedUser[0].id,
        username: updatedUser[0].username,
        email: updatedUser[0].email,
        createdAt: updatedUser[0].created_at,
        updatedAt: updatedUser[0].updated_at,
      },
    });
  } catch (error) {
    console.error("Update profile error:", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}
