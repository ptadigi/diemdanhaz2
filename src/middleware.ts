import { NextRequest, NextResponse } from 'next/server'
import jwt from 'jsonwebtoken'

const JWT_SECRET = process.env.JWT_SECRET || 'your-secret-key-change-in-production'

export function middleware(request: NextRequest) {
  // Only protect admin routes except login
  if (request.nextUrl.pathname.startsWith('/admin') && 
      !request.nextUrl.pathname.includes('/login')) {
    
    const token = request.cookies.get('admin_token')?.value

    if (!token) {
      // For client-side routing, we'll handle in the component
      return NextResponse.next()
    }

    try {
      jwt.verify(token, JWT_SECRET)
    } catch (error) {
      // Clear invalid token
      const response = NextResponse.next()
      response.cookies.delete('admin_token')
      return response
    }
  }

  return NextResponse.next()
}

export const config = {
  matcher: ['/admin/:path*']
}