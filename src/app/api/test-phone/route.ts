import { NextRequest, NextResponse } from 'next/server'
import { googleSheetsService } from '@/lib/google-sheets'

export async function POST(request: NextRequest) {
  try {
    const body = await request.json()
    const { khoa, phone } = body

    if (!khoa || !phone) {
      return NextResponse.json(
        { ok: false, error: 'Thiếu thông tin khóa học hoặc số điện thoại' },
        { status: 400 }
      )
    }

    // Normalize phone number for consistent searching
    const normalizePhone = (phone: string): string => {
      if (!phone) return ''
      const cleaned = phone.replace(/\D/g, '')
      return cleaned.startsWith('0') ? cleaned.substring(1) : cleaned
    }

    const normalizedPhone = normalizePhone(phone)

    console.log(`🔍 Testing Google Sheets connection...`)
    console.log(`📚 Khoa: ${khoa}`)
    console.log(`📱 Phone: ${phone} (normalized: ${normalizedPhone})`)

    // Test connection first
    const isConnected = await googleSheetsService.testConnection()
    console.log(`🔗 Connection status: ${isConnected ? '✅ Connected' : '❌ Failed'}`)

    if (!isConnected) {
      return NextResponse.json({
        ok: false,
        error: 'Không thể kết nối đến Google Sheets',
        details: 'Vui lòng kiểm tra lại cấu hình service account và quyền chia sẻ sheet'
      })
    }

    // Get sheet info
    const sheetInfo = await googleSheetsService.getSheetInfo(khoa)
    console.log(`📋 Sheet info:`, sheetInfo)

    if (sheetInfo.error) {
      return NextResponse.json({
        ok: false,
        error: 'Không tìm thấy sheet cho khóa học',
        details: sheetInfo.error,
        availableSheets: 'Vui lòng kiểm tra tên sheet trong Google Sheets'
      })
    }

    // Search for student
    console.log(`🔍 Searching for student with phone: ${phone} (normalized: ${normalizedPhone})`)
    const student = await googleSheetsService.findStudent(khoa, undefined, phone)
    
    if (student) {
      console.log(`✅ Found student:`, student)
      return NextResponse.json({
        ok: true,
        found: true,
        student: {
          name: student.name,
          khoa: student.khoa,
          phone: student.phone,
          cccd: student.cccd,
          row: student.row,
        },
        sheetInfo: {
          title: sheetInfo.title,
          headers: sheetInfo.headers,
          rowCount: sheetInfo.rowCount,
        },
        phoneInfo: {
          input: phone,
          normalized: normalizedPhone,
          found: student.phone,
          match: student.phone === phone || student.phone === normalizedPhone || 
                student.phone.includes(normalizedPhone) || normalizedPhone.includes(student.phone)
        }
      })
    } else {
      console.log(`❌ Student not found with phone: ${phone} (normalized: ${normalizedPhone})`)
      
      // Try to show sample data for debugging
      return NextResponse.json({
        ok: true,
        found: false,
        error: 'NOT_FOUND',
        message: `Không tìm thấy học viên với số điện thoại ${phone} trong khóa ${khoa}`,
        sheetInfo: {
          title: sheetInfo.title,
          headers: sheetInfo.headers,
          rowCount: sheetInfo.rowCount,
          sampleData: sheetInfo.sampleData,
        },
        phoneInfo: {
          input: phone,
          normalized: normalizedPhone,
          suggestion: 'Vui lòng kiểm tra lại số điện thoại hoặc khóa học. Có thể số điện thoại trong sheet có định dạng khác (có/không có số 0 ở đầu).'
        }
      })
    }

  } catch (error) {
    console.error('❌ Error testing Google Sheets:', error)
    return NextResponse.json(
      { 
        ok: false, 
        error: 'Lỗi khi test kết nối Google Sheets',
        details: error instanceof Error ? error.message : 'Unknown error'
      },
      { status: 500 }
    )
  }
}