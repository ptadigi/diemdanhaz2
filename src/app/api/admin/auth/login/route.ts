import { NextRequest, NextResponse } from 'next/server'
import jwt from 'jsonwebtoken'

// Admin users (in production, use database)
const ADMIN_USERS = [
  {
    id: '1',
    email: 'admin@az.vn',
    password: 'admin123', // In production, use hashed passwords
    name: 'Admin User',
    role: 'admin'
  }
]

const JWT_SECRET = process.env.JWT_SECRET || 'your-secret-key-change-in-production'

export async function POST(request: NextRequest) {
  try {
    const { email, password } = await request.json()

    // Find user
    const user = ADMIN_USERS.find(u => u.email === email && u.password === password)
    
    if (!user) {
      return NextResponse.json({
        ok: false,
        error: 'Invalid email or password'
      }, { status: 401 })
    }

    // Generate JWT token
    const token = jwt.sign(
      { 
        userId: user.id, 
        email: user.email, 
        role: user.role 
      },
      JWT_SECRET,
      { expiresIn: '24h' }
    )

    // Return user data without password
    const { password: _, ...userWithoutPassword } = user

    return NextResponse.json({
      ok: true,
      token,
      user: userWithoutPassword
    })

  } catch (error) {
    console.error('Login error:', error)
    return NextResponse.json({
      ok: false,
      error: 'Internal server error'
    }, { status: 500 })
  }
}