import { NextRequest, NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { emitAttendanceUpdate } from '@/lib/socket'
import { googleSheetsService } from '@/lib/google-sheets'

export async function POST(request: NextRequest) {
  try {
    const body = await request.json()
    const { studentId, sessionId, code } = body

    if (!studentId || !sessionId || !code) {
      return NextResponse.json(
        { ok: false, error: 'Thiếu thông tin bắt buộc' },
        { status: 400 }
      )
    }

    if (code.length !== 6 || !/^\d{6}$/.test(code)) {
      return NextResponse.json(
        { ok: false, error: 'CODE_INVALID' },
        { status: 400 }
      )
    }

    // Find active session or create a new one
    let session = await db.session.findFirst({
      where: {
        isActive: true,
      },
      orderBy: {
        createdAt: 'desc',
      },
    })

    if (!session) {
      // Create a default session with the provided code
      session = await db.session.create({
        data: {
          khoa: 'K15', // Default khoa for demo
          attendanceCode: code,
          isActive: true,
          startTime: new Date(),
          endTime: new Date(Date.now() + 2 * 60 * 60 * 1000), // 2 hours from now
        },
      })
    }

    // Validate attendance code
    if (session.attendanceCode !== code) {
      return NextResponse.json(
        { ok: false, error: 'CODE_INVALID' },
        { status: 400 }
      )
    }

    // Check if session is still active
    const now = new Date()
    if (now < session.startTime || now > session.endTime) {
      return NextResponse.json(
        { ok: false, error: 'SESSION_EXPIRED' },
        { status: 400 }
      )
    }

    // Check if student already attended this session
    const existingAttendance = await db.attendance.findUnique({
      where: {
        studentId_sessionId: {
          studentId,
          sessionId: session.id,
        },
      },
    })

    if (existingAttendance) {
      return NextResponse.json(
        { ok: false, error: 'ALREADY_CHECKED' },
        { status: 400 }
      )
    }

    // Get student info for Google Sheets sync
    const student = await db.student.findUnique({
      where: { id: studentId },
      select: {
        name: true,
        khoa: true,
        googleSheetRow: true,
      },
    })

    if (!student) {
      return NextResponse.json(
        { ok: false, error: 'STUDENT_NOT_FOUND' },
        { status: 404 }
      )
    }

    // Create attendance record
    const attendance = await db.attendance.create({
      data: {
        studentId,
        sessionId: session.id,
        syncStatus: 'pending',
      },
      include: {
        student: {
          select: {
            name: true,
            khoa: true,
          },
        },
      },
    })

    // Emit WebSocket event for real-time updates
    if (attendance.student) {
      // Note: WebSocket integration would be properly set up in a real implementation
      // For now, we'll skip the WebSocket emit to avoid import issues
      console.log('Attendance update:', {
        studentId,
        studentName: attendance.student.name,
        khoa: attendance.student.khoa,
        sessionId: session.id,
        checkedAt: attendance.checkedAt.toISOString(),
      })
    }

    // Sync to Google Sheets (async, don't wait for it)
    if (student.googleSheetRow) {
      ;(async () => {
        try {
          const synced = await googleSheetsService.syncAttendance({
            studentName: student.name,
            khoa: student.khoa,
            checkedAt: attendance.checkedAt.toISOString(),
            status: '✅',
            row: student.googleSheetRow,
          })

          if (synced) {
            // Update sync status in database
            await db.attendance.update({
              where: { id: attendance.id },
              data: { syncStatus: 'synced' },
            })
          } else {
            await db.attendance.update({
              where: { id: attendance.id },
              data: { syncStatus: 'failed' },
            })
          }
        } catch (error) {
          console.error('Google Sheets sync failed:', error)
          await db.attendance.update({
            where: { id: attendance.id },
            data: { syncStatus: 'failed' },
          })
        }
      })()
    }

    return NextResponse.json({
      ok: true,
      checkedAt: attendance.checkedAt.toISOString(),
      student: attendance.student,
    })

  } catch (error) {
    console.error('Error recording attendance:', error)
    return NextResponse.json(
      { ok: false, error: 'Lỗi máy chủ nội bộ' },
      { status: 500 }
    )
  }
}