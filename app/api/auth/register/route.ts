import { NextRequest, NextResponse } from "next/server";
import { sql } from "@/lib/db";
import {
  hashPassword,
  generateToken,
  validateEmail,
  validatePassword,
  validateUsername,
} from "@/lib/auth";

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { username, email, password } = body;

    // 1. Validation
    if (!username || !email || !password) {
      return NextResponse.json({ error: "All fields are required" }, { status: 400 });
    }

    if (!validateEmail(email)) {
      return NextResponse.json({ error: "Invalid email format" }, { status: 400 });
    }

    const userCheck = validateUsername(username);
    if (!userCheck.valid) {
      return NextResponse.json({ error: userCheck.message }, { status: 400 });
    }

    // 2. Check Existence
    const existingUser = await sql`
      SELECT id FROM users WHERE email = ${email} OR username = ${username}
    `;

    if (existingUser.length > 0) {
      return NextResponse.json(
        { error: "Username or Email already taken" },
        { status: 409 }
      );
    }

    // 3. Create User
    const passwordHash = await hashPassword(password);

    // We let the database handle the ID (SERIAL) automatically
    const newUser = await sql`
      INSERT INTO users (username, email, password_hash)
      VALUES (${username}, ${email}, ${passwordHash})
      RETURNING id, username, email, created_at
    `;

    const user = newUser[0];

    // 4. Token & Response
    const token = generateToken({
      userId: String(user.id), // Convert numeric ID to string for the token
      email: user.email,
      username: user.username,
    });

    return NextResponse.json(
      {
        message: "User registered successfully",
        user: {
          id: user.id, // This will be a number (1, 2, 3...)
          username: user.username,
          email: user.email,
          createdAt: user.created_at,
        },
        token,
      },
      { status: 201 }
    );

  } catch (error: any) {
    console.error("Registration crash:", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}