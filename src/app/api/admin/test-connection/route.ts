import { NextRequest, NextResponse } from 'next/server'
import { googleSheetsService } from '@/lib/google-sheets'

export async function POST(request: NextRequest) {
  try {
    const isConnected = await googleSheetsService.testConnection()

    return NextResponse.json({
      ok: true,
      connected: isConnected,
      message: isConnected 
        ? 'Kết nối Google Sheets thành công' 
        : 'Kết nối Google Sheets thất bại',
    })

  } catch (error) {
    console.error('Error testing Google Sheets connection:', error)
    return NextResponse.json(
      { 
        ok: false, 
        connected: false,
        error: error instanceof Error ? error.message : 'Lỗi không xác định',
        message: 'Kết nối Google Sheets thất bại'
      },
      { status: 500 }
    )
  }
}