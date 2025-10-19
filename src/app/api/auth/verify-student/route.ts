import { NextRequest, NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { googleSheetsService } from '@/lib/google-sheets'

export async function POST(request: NextRequest) {
  try {
    const body = await request.json()
    const { khoa, cccd, phone } = body

    if (!khoa || (!cccd && !phone)) {
      return NextResponse.json(
        { ok: false, error: 'Thiếu thông tin bắt buộc' },
        { status: 400 }
      )
    }

    // Normalize phone number for consistent searching
    const normalizePhone = (phone: string): string => {
      if (!phone) return ''
      const cleaned = phone.replace(/\D/g, '')
      return cleaned.startsWith('0') ? cleaned.substring(1) : cleaned
    }

    const normalizedPhone = phone ? normalizePhone(phone) : ''

    // First, try to find student in database (cache)
    let student = null
    
    if (cccd) {
      student = await db.student.findFirst({
        where: {
          cccd,
          khoa,
        },
      })
    } else if (phone) {
      // Try both exact match and normalized match
      student = await db.student.findFirst({
        where: {
          khoa,
          OR: [
            { phone: phone }, // exact match
            { phone: normalizedPhone }, // normalized match
            // Also try to match by removing leading 0 from stored phone
            { 
              phone: {
                contains: normalizedPhone
              }
            }
          ]
        },
      })
    }

    // If not found in database, search Google Sheets (REAL DATA ONLY)
    if (!student) {
      try {
        const sheetsStudent = await googleSheetsService.findStudent(khoa, cccd, phone)
        
        if (sheetsStudent) {
          // Create student in database with Google Sheets info (cache for performance)
          student = await db.student.create({
            data: {
              name: sheetsStudent.name,
              khoa: sheetsStudent.khoa,
              cccd: sheetsStudent.cccd,
              phone: sheetsStudent.phone,
              googleSheetRow: sheetsStudent.row,
            },
          })
        }
      } catch (sheetsError) {
        console.error('Google Sheets lookup failed:', sheetsError)
        // Return error if Google Sheets fails - NO MOCK DATA FALLBACK
        return NextResponse.json(
          { ok: false, error: 'Lỗi kết nối Google Sheets, vui lòng thử lại' },
          { status: 500 }
        )
      }
    }

    if (!student) {
      return NextResponse.json(
        { ok: false, error: 'NOT_FOUND' },
        { status: 404 }
      )
    }

    return NextResponse.json({
      ok: true,
      student: {
        id: student.id,
        name: student.name,
        khoa: student.khoa,
        cccd: student.cccd,
        phone: student.phone,
        googleSheetRow: student.googleSheetRow,
      },
    })

  } catch (error) {
    console.error('Error verifying student:', error)
    return NextResponse.json(
      { ok: false, error: 'Lỗi máy chủ nội bộ' },
      { status: 500 }
    )
  }
}