import { NextRequest, NextResponse } from 'next/server'
import { GoogleSheetsManager } from '@/lib/google-sheets'

export async function GET() {
  try {
    console.log('🔍 Starting to fetch khoa list from Google Sheets...')
    const sheetsManager = new GoogleSheetsManager()
    
    // Get all available sheets
    const sheetInfo = await sheetsManager.getAllSheetsInfo()
    console.log('📊 Raw sheet info:', sheetInfo)
    
    // Extract khoa names from sheet titles
    const allTitles = sheetInfo.map(sheet => sheet.title)
    console.log('📋 All sheet titles:', allTitles)
    
    const khoaList = sheetInfo
      .map(sheet => sheet.title)
      .filter(title => {
        // Filter for valid khoa patterns (K15, K16, etc.)
        const isValid = /^K\d{2}$/.test(title.trim())
        console.log(`🔍 Checking title "${title}": ${isValid}`)
        return isValid
      })
      .sort()
    
    console.log('✅ Final khoa list:', khoaList)
    
    return NextResponse.json({
      ok: true,
      khoaList,
      sheetInfo,
      allTitles
    })
  } catch (error) {
    console.error('❌ Error fetching khoa list:', error)
    return NextResponse.json({
      ok: false,
      error: 'Failed to fetch khoa list',
      khoaList: ['K15', 'K16', 'K17', 'K18', 'K19', 'K20'] // Fallback
    }, { status: 500 })
  }
}