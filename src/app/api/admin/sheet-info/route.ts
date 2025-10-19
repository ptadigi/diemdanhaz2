import { NextRequest, NextResponse } from 'next/server'
import { googleSheetsService } from '@/lib/google-sheets'

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url)
    const khoa = searchParams.get('khoa')

    if (!khoa) {
      return NextResponse.json(
        { ok: false, error: 'Thiếu thông tin khóa học' },
        { status: 400 }
      )
    }

    const sheetInfo = await googleSheetsService.getSheetInfo(khoa)

    if (sheetInfo.error) {
      return NextResponse.json({
        ok: false,
        error: sheetInfo.error,
      })
    }

    return NextResponse.json({
      ok: true,
      sheetInfo,
    })

  } catch (error) {
    console.error('Error getting sheet info:', error)
    return NextResponse.json(
      { 
        ok: false, 
        error: error instanceof Error ? error.message : 'Lỗi không xác định' 
      },
      { status: 500 }
    )
  }
}