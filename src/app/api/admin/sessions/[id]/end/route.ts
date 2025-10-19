import { NextRequest, NextResponse } from 'next/server'
import { db } from '@/lib/db'

export async function POST(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const sessionId = params.id

    const session = await db.session.findUnique({
      where: { id: sessionId },
    })

    if (!session) {
      return NextResponse.json(
        { ok: false, error: 'Phiên không tồn tại' },
        { status: 404 }
      )
    }

    // Deactivate session
    const updatedSession = await db.session.update({
      where: { id: sessionId },
      data: {
        isActive: false,
        endTime: new Date(),
      },
    })

    // Emit WebSocket event for session status
    // Note: WebSocket integration would be properly set up in a real implementation
    console.log('Session ended:', {
      khoa: session.khoa,
      isActive: false,
      sessionId: session.id,
    })

    return NextResponse.json({
      ok: true,
      session: {
        id: updatedSession.id,
        khoa: updatedSession.khoa,
        isActive: updatedSession.isActive,
        endTime: updatedSession.endTime,
      },
    })

  } catch (error) {
    console.error('Error ending session:', error)
    return NextResponse.json(
      { ok: false, error: 'Lỗi máy chủ nội bộ' },
      { status: 500 }
    )
  }
}