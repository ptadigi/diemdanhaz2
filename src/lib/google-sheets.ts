import { GoogleSpreadsheet } from 'google-spreadsheet'
import { JWT } from 'google-auth-library'

interface GoogleSheetsConfig {
  spreadsheetId: string
  clientEmail: string
  privateKey: string
}

interface StudentData {
  name: string
  cccd: string
  phone: string
  khoa: string
  row: number
}

interface AttendanceSyncData {
  studentName: string
  khoa: string
  checkedAt: string
  status: '✅' | '❌'
  row: number
}

class GoogleSheetsService {
  private doc: GoogleSpreadsheet | null = null
  private config: GoogleSheetsConfig | null = null

  constructor() {
    this.config = {
      spreadsheetId: process.env.GOOGLE_SHEET_ID || '',
      clientEmail: process.env.GOOGLE_SERVICE_ACCOUNT_EMAIL || '',
      privateKey: process.env.GOOGLE_PRIVATE_KEY?.replace(/\\n/g, '\n') || '',
    }
  }

  private async initialize() {
    if (!this.config?.spreadsheetId || !this.config?.clientEmail || !this.config?.privateKey) {
      throw new Error('Missing Google Sheets configuration')
    }

    if (this.doc) return this.doc

    const serviceAccountAuth = new JWT({
      email: this.config.clientEmail,
      key: this.config.privateKey,
      scopes: ['https://www.googleapis.com/auth/spreadsheets'],
    })

    this.doc = new GoogleSpreadsheet(this.config.spreadsheetId, serviceAccountAuth)
    await this.doc.loadInfo()
    
    return this.doc
  }

  async findStudent(khoa: string, cccd?: string, phone?: string): Promise<StudentData | null> {
    try {
      const doc = await this.initialize()
      
      // Try different sheet name formats
      let sheet = doc.sheetsByTitle[khoa] || 
                  doc.sheetsByTitle[`Khóa ${khoa}`] ||
                  doc.sheetsByTitle[`K${khoa.replace('K', '')}`] ||
                  doc.sheetsByTitle[`KHÓA ${khoa}`]

      // If still not found, try to find by title containing the khoa
      if (!sheet) {
        const sheets = doc.sheetsByIndex
        sheet = sheets.find(s => 
          s.title.toLowerCase().includes(khoa.toLowerCase()) ||
          s.title.toLowerCase().includes(`khóa ${khoa.toLowerCase().replace('k', '')}`)
        )
      }
      
      if (!sheet) {
        console.log(`Sheet not found for khoa: ${khoa}. Available sheets:`, doc.sheetTitles)
        return null
      }

      await sheet.loadHeaderRow()
      const rows = await sheet.getRows()
      
      console.log(`Searching in sheet "${sheet.title}" with ${rows.length} rows`)
      console.log('Headers:', sheet.headerValues)
      
      for (let i = 0; i < rows.length; i++) {
        const row = rows[i]
        
        // Access raw data directly - fix the property name
        const rawData = row._rawData || row.rawData || []
        const headers = sheet.headerValues || []
        
        // Create object from raw data
        const rowData: any = {}
        headers.forEach((header: string, index: number) => {
          rowData[header] = rawData[index]
        })
        
        // Also try to access directly via row object
        const directRowData: any = {}
        headers.forEach((header: string) => {
          directRowData[header] = row[header]
        })
        
        // Try different column name formats for CCCD
        const rowCccd = rowData['CCCD'] || directRowData['CCCD'] ||
                       rowData['Căn cước'] || directRowData['Căn cước'] ||
                       rowData['CMND/CCCD'] || directRowData['CMND/CCCD'] ||
                       rowData['CMND'] || directRowData['CMND'] ||
                       rowData['Căn cước công dân'] || directRowData['Căn cước công dân'] ||
                       rowData['Identity Card'] || directRowData['Identity Card'] ||
                       rowData['ID Card'] || directRowData['ID Card']

        // Try different column name formats for Phone
        const rowPhone = rowData['SĐT'] || directRowData['SĐT'] ||
                        rowData['Điện thoại'] || directRowData['Điện thoại'] ||
                        rowData['Phone'] || directRowData['Phone'] ||
                        rowData['Số điện thoại'] || directRowData['Số điện thoại'] ||
                        rowData['Mobile'] || directRowData['Mobile'] ||
                        rowData['Contact'] || directRowData['Contact']

        // Try different column name formats for Name
        const rowName = rowData['HỌ VÀ TÊN'] || directRowData['HỌ VÀ TÊN'] ||
                       rowData['Họ tên'] || directRowData['Họ tên'] ||
                       rowData['Tên'] || directRowData['Tên'] ||
                       rowData['Name'] || directRowData['Name'] ||
                       rowData['Họ và tên'] || directRowData['Họ và tên'] ||
                       rowData['Full Name'] || directRowData['Full Name']

        console.log(`Row ${i + 2}: Name="${rowName}", CCCD="${rowCccd}", Phone="${rowPhone}"`)
        
        // Debug: Show all available data
        if (i < 5) {
          console.log(`Row ${i + 2} Raw data:`, rawData)
          console.log(`Row ${i + 2} Direct access:`, directRowData)
          console.log(`Row ${i + 2} Row object keys:`, Object.keys(row))
        }
        
        // Normalize phone numbers for comparison
        const normalizePhone = (phone: string | undefined): string => {
          if (!phone) return ''
          // Remove all non-digit characters
          const cleaned = phone.replace(/\D/g, '')
          // Remove leading 0 if present
          return cleaned.startsWith('0') ? cleaned.substring(1) : cleaned
        }
        
        const normalizedInputPhone = phone ? normalizePhone(phone) : ''
        const normalizedRowPhone = normalizePhone(rowPhone)
        
        // Special debug for phone numbers
        if (rowPhone && (rowPhone.includes('971341138') || normalizedRowPhone === '971341138')) {
          console.log(`🎯 FOUND PHONE MATCH in row ${i + 2}:`, {
            name: rowName,
            cccd: rowCccd,
            phone: rowPhone,
            normalizedPhone: normalizedRowPhone,
            fullData: rawData,
            directData: directRowData
          })
        }
        
        if ((cccd && rowCccd === cccd) || (phone && normalizedRowPhone === normalizedInputPhone)) {
          return {
            name: rowName || 'Unknown',
            cccd: rowCccd || '',
            phone: rowPhone || '',
            khoa,
            row: i + 2, // +2 because header row is 1-indexed and rows start from 2
          }
        }
      }
      
      return null
    } catch (error) {
      console.error('Error finding student in Google Sheets:', error)
      return null
    }
  }

  async syncAttendance(data: AttendanceSyncData): Promise<boolean> {
    try {
      const doc = await this.initialize()
      
      // Try different sheet name formats
      let sheet = doc.sheetsByTitle[data.khoa] || 
                  doc.sheetsByTitle[`Khóa ${data.khoa}`] ||
                  doc.sheetsByTitle[`K${data.khoa.replace('K', '')}`] ||
                  doc.sheetsByTitle[`KHÓA ${data.khoa}`]

      // If still not found, try to find by title containing the khoa
      if (!sheet) {
        const sheets = doc.sheetsByIndex
        sheet = sheets.find(s => 
          s.title.toLowerCase().includes(data.khoa.toLowerCase()) ||
          s.title.toLowerCase().includes(`khóa ${data.khoa.toLowerCase().replace('k', '')}`)
        )
      }
      
      if (!sheet) {
        console.log(`Sheet not found for khoa: ${data.khoa}`)
        return false
      }

      await sheet.loadHeaderRow()
      const rows = await sheet.getRows()
      
      if (data.row > 0 && data.row <= rows.length) {
        const row = rows[data.row - 1]
        
        // Try different column name formats for attendance status
        const statusColumns = ['Điểm danh', 'Attendance', 'Trạng thái', 'Status', 'Check-in', 'Presence']
        const statusColumn = statusColumns.find(col => sheet.headerValues?.includes(col)) || 'Điểm danh'
        
        // Try different column name formats for time
        const timeColumns = ['Thời gian', 'Time', 'Check-in Time', 'Giờ điểm danh', 'Timestamp']
        const timeColumn = timeColumns.find(col => sheet.headerValues?.includes(col)) || 'Thời gian'
        
        row[statusColumn] = data.status
        row[timeColumn] = new Date(data.checkedAt).toLocaleString('vi-VN', {
          day: '2-digit',
          month: '2-digit',
          year: 'numeric',
          hour: '2-digit',
          minute: '2-digit'
        })
        
        await row.save()
        console.log(`Synced attendance for ${data.studentName} at row ${data.row}`)
        return true
      }
      
      return false
    } catch (error) {
      console.error('Error syncing attendance to Google Sheets:', error)
      return false
    }
  }

  async testConnection(): Promise<boolean> {
    try {
      const doc = await this.initialize()
      console.log(`Connected to spreadsheet: ${doc.title}`)
      
      // Try different ways to get sheet titles
      const sheetTitles = doc.sheetTitles || 
                         Object.keys(doc.sheetsByTitle) ||
                         doc.sheetsByIndex.map((sheet: any) => sheet.title)
      
      console.log('Available sheets:', sheetTitles)
      return true
    } catch (error) {
      console.error('Google Sheets connection test failed:', error)
      return false
    }
  }

  async getAllSheetsInfo(): Promise<Array<{title: string, rowCount: number}>> {
    try {
      console.log('🔗 Initializing Google Sheets connection...')
      const doc = await this.initialize()
      console.log('✅ Google Sheets connected, title:', doc.title)
      
      // Get all sheets
      const sheets = doc.sheetsByIndex
      console.log('📊 Found sheets:', sheets.length)
      
      const sheetsInfo = []
      for (let i = 0; i < sheets.length; i++) {
        const sheet = sheets[i]
        console.log(`📋 Processing sheet ${i}: "${sheet.title}"`)
        
        try {
          // Try to get basic sheet info without loading rows first
          const sheetInfo = {
            title: sheet.title,
            rowCount: sheet.rowCount || 0
          }
          
          // Try to load header and rows only if sheet has data
          if (sheet.rowCount > 1) {
            try {
              await sheet.loadHeaderRow()
              const rows = await sheet.getRows()
              console.log(`📄 Sheet "${sheet.title}" has ${rows.length} data rows`)
              sheetInfo.rowCount = rows.length
            } catch (headerError) {
              console.warn(`⚠️ Could not load header for sheet "${sheet.title}":`, headerError.message)
              // Use the sheet's raw row count
              sheetInfo.rowCount = Math.max(0, (sheet.rowCount || 1) - 1) // Subtract header row
            }
          } else {
            console.log(`📄 Sheet "${sheet.title}" is empty or has only header`)
          }
          
          sheetsInfo.push(sheetInfo)
        } catch (sheetError) {
          console.error(`❌ Error processing sheet "${sheet.title}":`, sheetError)
          // Still add the sheet even if we can't process it
          sheetsInfo.push({
            title: sheet.title,
            rowCount: 0
          })
        }
      }
      
      console.log('✅ Final sheets info:', sheetsInfo)
      return sheetsInfo
    } catch (error) {
      console.error('❌ Error getting all sheets info:', error)
      throw error
    }
  }

  async getSheetInfo(khoa: string): Promise<any> {
    try {
      const doc = await this.initialize()
      
      // Try different sheet name formats
      let sheet = doc.sheetsByTitle[khoa] || 
                  doc.sheetsByTitle[`Khóa ${khoa}`] ||
                  doc.sheetsByTitle[`K${khoa.replace('K', '')}`] ||
                  doc.sheetsByTitle[`KHÓA ${khoa}`]

      // If still not found, try to find by title containing the khoa
      if (!sheet) {
        const sheets = doc.sheetsByIndex
        sheet = sheets.find(s => 
          s.title.toLowerCase().includes(khoa.toLowerCase()) ||
          s.title.toLowerCase().includes(`khóa ${khoa.toLowerCase().replace('k', '')}`)
        )
      }
      
      if (!sheet) {
        return { error: `Sheet not found for khoa: ${khoa}` }
      }

      await sheet.loadHeaderRow()
      const rows = await sheet.getRows()
      
      return {
        title: sheet.title,
        rowCount: rows.length,
        headers: sheet.headerValues,
        sampleData: rows.slice(0, 3).map(row => {
          // Access raw data directly - fix the property name
          const rawData = row._rawData || row.rawData || []
          const headers = sheet.headerValues || []
          
          // Create object from raw data
          const rowData: any = {}
          headers.forEach((header: string, index: number) => {
            rowData[header] = rawData[index]
          })
          
          // Also try to access directly via row object
          const directRowData: any = {}
          headers.forEach((header: string) => {
            directRowData[header] = row[header]
          })
          
          // Try different column name formats for Name
          const name = rowData['HỌ VÀ TÊN'] || directRowData['HỌ VÀ TÊN'] ||
                     rowData['Họ tên'] || directRowData['Họ tên'] ||
                     rowData['Tên'] || directRowData['Tên'] ||
                     rowData['Name'] || directRowData['Name'] ||
                     rowData['Họ và tên'] || directRowData['Họ và tên'] ||
                     rowData['Full Name'] || directRowData['Full Name']
          
          // Try different column name formats for CCCD
          const cccd = rowData['CCCD'] || directRowData['CCCD'] ||
                      rowData['Căn cước'] || directRowData['Căn cước'] ||
                      rowData['CMND/CCCD'] || directRowData['CMND/CCCD'] ||
                      rowData['CMND'] || directRowData['CMND'] ||
                      rowData['Căn cước công dân'] || directRowData['Căn cước công dân'] ||
                      rowData['Identity Card'] || directRowData['Identity Card'] ||
                      rowData['ID Card'] || directRowData['ID Card']
          
          // Try different column name formats for Phone
          const phone = rowData['SĐT'] || directRowData['SĐT'] ||
                       rowData['Điện thoại'] || directRowData['Điện thoại'] ||
                       rowData['Phone'] || directRowData['Phone'] ||
                       rowData['Số điện thoại'] || directRowData['Số điện thoại'] ||
                       rowData['Mobile'] || directRowData['Mobile'] ||
                       rowData['Contact'] || directRowData['Contact']
          
          return {
            name: name || 'Unknown',
            cccd: cccd || '',
            phone: phone || '',
          }
        })
      }
    } catch (error) {
      console.error('Error getting sheet info:', error)
      return { error: error instanceof Error ? error.message : 'Unknown error' }
    }
  }
}

export const GoogleSheetsManager = GoogleSheetsService
export const googleSheetsService = new GoogleSheetsService()