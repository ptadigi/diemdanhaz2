import { NextRequest, NextResponse } from 'next/server'
import { db } from '@/lib/db'

// GET - List all sessions
export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url)
    const khoa = searchParams.get('khoa')
    const isActive = searchParams.get('isActive')

    const where: any = {}
    if (khoa) where.khoa = khoa
    if (isActive !== null) where.isActive = isActive === 'true'

    const sessions = await db.session.findMany({
      where,
      include: {
        attendances: {
          include: {
            student: {
              select: {
                name: true,
                cccd: true,
                phone: true,
              },
            },
          },
          orderBy: {
            checkedAt: 'desc',
          },
        },
        _count: {
          select: {
            attendances: true,
          },
        },
      },
      orderBy: {
        createdAt: 'desc',
      },
    })

    return NextResponse.json({
      ok: true,
      sessions: sessions.map(session => ({
        id: session.id,
        khoa: session.khoa,
        attendanceCode: session.attendanceCode,
        isActive: session.isActive,
        startTime: session.startTime,
        endTime: session.endTime,
        createdAt: session.createdAt,
        updatedAt: session.updatedAt,
        attendanceCount: session._count.attendances,
        recentAttendances: session.attendances.slice(0, 10).map(att => ({
          id: att.id,
          studentName: att.student.name,
          checkedAt: att.checkedAt,
          syncStatus: att.syncStatus,
        })),
      })),
    })

  } catch (error) {
    console.error('Error fetching sessions:', error)
    return NextResponse.json(
      { ok: false, error: 'Lỗi máy chủ nội bộ' },
      { status: 500 }
    )
  }
}

// POST - Create new session
export async function POST(request: NextRequest) {
  try {
    const body = await request.json()
    const { khoa, durationHours = 2 } = body

    if (!khoa) {
      return NextResponse.json(
        { ok: false, error: 'Thiếu thông tin khóa học' },
        { status: 400 }
      )
    }

    // Generate random 6-digit code
    const attendanceCode = Math.floor(100000 + Math.random() * 900000).toString()

    // Deactivate existing sessions for this khoa
    await db.session.updateMany({
      where: {
        khoa,
        isActive: true,
      },
      data: {
        isActive: false,
      },
    })

    // Create new session
    const session = await db.session.create({
      data: {
        khoa,
        attendanceCode,
        isActive: true,
        startTime: new Date(),
        endTime: new Date(Date.now() + durationHours * 60 * 60 * 1000),
      },
    })

    // Emit WebSocket event for session status
    // Note: WebSocket integration would be properly set up in a real implementation
    console.log('Session created:', {
      khoa,
      isActive: true,
      sessionId: session.id,
      attendanceCode,
    })

    return NextResponse.json({
      ok: true,
      session: {
        id: session.id,
        khoa: session.khoa,
        attendanceCode: session.attendanceCode,
        isActive: session.isActive,
        startTime: session.startTime,
        endTime: session.endTime,
      },
    })

  } catch (error) {
    console.error('Error creating session:', error)
    return NextResponse.json(
      { ok: false, error: 'Lỗi máy chủ nội bộ' },
      { status: 500 }
    )
  }
}