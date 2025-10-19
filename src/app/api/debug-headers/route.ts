import { NextRequest, NextResponse } from "next/server"
import { GoogleSpreadsheet } from "google-spreadsheet"
import { JWT } from "google-auth-library"

export async function GET(request: NextRequest) {
  try {
    const config = {
      spreadsheetId: process.env.GOOGLE_SHEET_ID || "",
      clientEmail: process.env.GOOGLE_SERVICE_ACCOUNT_EMAIL || "",
      privateKey: process.env.GOOGLE_PRIVATE_KEY?.replace(/\\n/g, "\n") || "",
    }

    const serviceAccountAuth = new JWT({
      email: config.clientEmail,
      key: config.privateKey,
      scopes: ["https://www.googleapis.com/auth/spreadsheets"],
    })

    const doc = new GoogleSpreadsheet(config.spreadsheetId, serviceAccountAuth)
    await doc.loadInfo()

    console.log("📋 Spreadsheet title:", doc.title)
    console.log("📋 Available sheets:", Object.keys(doc.sheetsByTitle))

    const result = {
      spreadsheetTitle: doc.title,
      sheets: []
    }

    const sheetTitles = Object.keys(doc.sheetsByTitle)
    
    for (const sheetTitle of sheetTitles) {
      const sheet = doc.sheetsByTitle[sheetTitle]
      
      try {
        await sheet.loadHeaderRow()
        console.log(`📋 Sheet "${sheetTitle}" headers:`, sheet.headerValues)
        
        const rows = await sheet.getRows({ limit: 3 })
        console.log(`📋 Sheet "${sheetTitle}" first row data:`, rows[0] ? Object.keys(rows[0]) : "No rows")
        
        result.sheets.push({
          title: sheetTitle,
          headers: sheet.headerValues,
          rowCount: sheet.rowCount,
          firstRowKeys: rows[0] ? Object.keys(rows[0]) : [],
          sampleData: rows.map(row => {
            const obj = {}
            sheet.headerValues.forEach(header => {
              obj[header] = row[header]
            })
            return obj
          })
        })
      } catch (error) {
        console.error(`❌ Error loading sheet "${sheetTitle}":`, error)
        result.sheets.push({
          title: sheetTitle,
          error: error instanceof Error ? error.message : "Unknown error"
        })
      }
    }

    return NextResponse.json({
      ok: true,
      data: result
    })

  } catch (error) {
    console.error("❌ Error:", error)
    return NextResponse.json(
      { 
        ok: false, 
        error: error instanceof Error ? error.message : "Unknown error"
      },
      { status: 500 }
    )
  }
}
