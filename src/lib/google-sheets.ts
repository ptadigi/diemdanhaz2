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
      
      // Get all cells data to ensure we have the correct values
      await sheet.loadCells()
      const headerRow = sheet.headerValues || []
      
      for (let i = 0; i < rows.length; i++) {
        const row = rows[i]
        const rowIndex = i + 2 // Google Sheets rows are 1-indexed, header is row 1
        
        // Get cell values directly for more reliable data access
        const rowData: any = {}
        headerRow.forEach((header: string, colIndex: number) => {
          try {
            const cell = sheet.getCell(rowIndex - 1, colIndex) // 0-indexed for getCell
            rowData[header] = cell.value || ''
          } catch (error) {
            rowData[header] = ''
          }
        })
        
        // Also try row object as fallback
        const fallbackData: any = {}
        headerRow.forEach((header: string) => {
          fallbackData[header] = row[header] || ''
        })
        
        // Try different column name formats for CCCD
        const rowCccd = rowData['CCCD'] || fallbackData['CCCD'] ||
                       rowData['Căn cước'] || fallbackData['Căn cước'] ||
                       rowData['CMND/CCCD'] || fallbackData['CMND/CCCD'] ||
                       rowData['CMND'] || fallbackData['CMND'] ||
                       rowData['Căn cước công dân'] || fallbackData['Căn cước công dân'] ||
                       rowData['Identity Card'] || fallbackData['Identity Card'] ||
                       rowData['ID Card'] || fallbackData['ID Card']

        // Try different column name formats for Phone
        const rowPhone = rowData['SĐT'] || fallbackData['SĐT'] ||
                        rowData['Điện thoại'] || fallbackData['Điện thoại'] ||
                        rowData['Phone'] || fallbackData['Phone'] ||
                        rowData['Số điện thoại'] || fallbackData['Số điện thoại'] ||
                        rowData['Mobile'] || fallbackData['Mobile'] ||
                        rowData['Contact'] || fallbackData['Contact']

        // Try different column name formats for Name
        const rowName = rowData['HỌ VÀ TÊN'] || fallbackData['HỌ VÀ TÊN'] ||
                       rowData['Họ tên'] || fallbackData['Họ tên'] ||
                       rowData['Tên'] || fallbackData['Tên'] ||
                       rowData['Name'] || fallbackData['Name'] ||
                       rowData['Họ và tên'] || fallbackData['Họ và tên'] ||
                       rowData['Full Name'] || fallbackData['Full Name']

        console.log(`Row ${rowIndex}: Name="${rowName}", CCCD="${rowCccd}", Phone="${rowPhone}"`)
        
        // Debug: Show all available data for first few rows
        if (i < 3) {
          console.log(`Row ${rowIndex} Cell data:`, rowData)
          console.log(`Row ${rowIndex} Fallback data:`, fallbackData)
          console.log(`Row ${rowIndex} Raw row object:`, Object.keys(row).map(key => `${key}: ${row[key]}`))
        }
        
        // Normalize phone numbers for comparison
        const normalizePhone = (phone: string | undefined): string => {
          if (!phone) return ''
          // Remove all non-digit characters
          const cleaned = phone.toString().replace(/\D/g, '')
          // Remove leading 0 if present
          return cleaned.startsWith('0') ? cleaned.substring(1) : cleaned
        }
        
        const normalizedInputPhone = phone ? normalizePhone(phone) : ''
        const normalizedRowPhone = normalizePhone(rowPhone)
        
        // Special debug for phone numbers
        if (rowPhone && (rowPhone.includes('971341138') || normalizedRowPhone === '971341138')) {
          console.log(`🎯 FOUND PHONE MATCH in row ${rowIndex}:`, {
            name: rowName,
            cccd: rowCccd,
            phone: rowPhone,
            normalizedPhone: normalizedRowPhone,
            fullData: rowData,
            fallbackData: fallbackData
          })
        }
        
        // Check for match
        const cccdMatch = cccd && rowCccd && rowCccd.toString().trim() === cccd.trim()
        const phoneMatch = phone && normalizedRowPhone && normalizedRowPhone === normalizedInputPhone
        
        if (cccdMatch || phoneMatch) {
          console.log(`✅ FOUND STUDENT MATCH:`, {
            name: rowName,
            cccd: rowCccd,
            phone: rowPhone,
            matchType: cccdMatch ? 'CCCD' : 'Phone',
            row: rowIndex
          })
          
          return {
            name: rowName || 'Unknown',
            cccd: rowCccd || '',
            phone: rowPhone || '',
            khoa,
            row: rowIndex,
          }
        }
      }
      
      console.log(`❌ No student found with CCCD: ${cccd} or Phone: ${phone}`)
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
      await sheet.loadCells()
      const rows = await sheet.getRows()
      const headers = sheet.headerValues || []
      
      console.log(`📝 Syncing attendance for ${data.studentName} at row ${data.row} in sheet "${sheet.title}"`)
      console.log(`📋 Available headers:`, headers)
      
      if (data.row > 0 && data.row <= rows.length + 1) { // +1 because header is row 1
        const row = rows[data.row - 2] // -2 because rows array is 0-indexed and data.row includes header
        
        // Find the correct attendance column - look for date columns
        const today = new Date()
        const dateStr = today.toLocaleDateString('vi-VN', {
          day: '2-digit',
          month: '2-digit'
        }).replace(/\//g, '')
        
        console.log(`🔍 Looking for attendance columns...`)
        console.log(`📅 Today's date formats: ${dateStr}, ${today.getDate()}/${today.getMonth() + 1}`)
        
        // Try to find columns that match today's date
        const possibleDateColumns = headers.filter(header => {
          const headerStr = header.toString().toLowerCase()
          return headerStr.includes(dateStr) || 
                 headerStr.includes(`${today.getDate()}/${today.getMonth() + 1}`) ||
                 headerStr.includes(`${today.getMonth() + 1}/${today.getDate()}`) ||
                 headerStr.includes('22/09') || // Specific date from logs
                 headerStr.includes('24/09') ||
                 headerStr.includes('29/09') ||
                 headerStr.includes('01/10') ||
                 headerStr.includes('điểm danh') ||
                 headerStr.includes('attendance')
        })
        
        console.log(`📅 Found possible date columns:`, possibleDateColumns)
        
        // Use the first matching column or a default
        let attendanceColumn = possibleDateColumns[0] || 'Điểm danh'
        
        // If no date column found, try to find any empty column after basic info
        if (!possibleDateColumns.length) {
          console.log(`🔍 No date column found, looking for empty columns...`)
          for (let colIndex = 0; colIndex < headers.length; colIndex++) {
            const header = headers[colIndex]
            const cell = sheet.getCell(data.row - 1, colIndex) // data.row is 1-indexed
            
            // Skip basic info columns
            const basicInfoColumns = ['stt', 'ngày đk', 'họ và tên', 'ngày sinh', 'cccd', 'sđt', 'hạng', 'tt', 'khu vực', 'khóa']
            if (!basicInfoColumns.includes(header.toString().toLowerCase()) && !cell.value) {
              attendanceColumn = header
              console.log(`📅 Found empty column: ${header} at index ${colIndex}`)
              break
            }
          }
        }
        
        // Also find a time column
        const timeColumns = headers.filter(header => {
          const headerStr = header.toString().toLowerCase()
          return headerStr.includes('thời gian') || 
                 headerStr.includes('time') ||
                 headerStr.includes('giờ') ||
                 headerStr.includes('timestamp')
        })
        
        const timeColumn = timeColumns[0] || null
        
        console.log(`📝 Using attendance column: ${attendanceColumn}`)
        console.log(`⏰ Using time column: ${timeColumn || 'N/A'}`)
        
        // Update the attendance status
        try {
          // Use direct cell manipulation for more reliable updates
          const attendanceColIndex = headers.indexOf(attendanceColumn)
          if (attendanceColIndex >= 0) {
            const attendanceCell = sheet.getCell(data.row - 1, attendanceColIndex)
            attendanceCell.value = data.status
            console.log(`✅ Updated attendance cell (${data.row - 1}, ${attendanceColIndex}) with: ${data.status}`)
          } else {
            // Fallback to row object
            row[attendanceColumn] = data.status
            console.log(`✅ Updated attendance via row object: ${attendanceColumn} = ${data.status}`)
          }
          
          // Update time if time column exists
          if (timeColumn) {
            const timeValue = new Date(data.checkedAt).toLocaleString('vi-VN', {
              day: '2-digit',
              month: '2-digit',
              year: 'numeric',
              hour: '2-digit',
              minute: '2-digit'
            })
            
            const timeColIndex = headers.indexOf(timeColumn)
            if (timeColIndex >= 0) {
              const timeCell = sheet.getCell(data.row - 1, timeColIndex)
              timeCell.value = timeValue
              console.log(`✅ Updated time cell (${data.row - 1}, ${timeColIndex}) with: ${timeValue}`)
            } else {
              row[timeColumn] = timeValue
              console.log(`✅ Updated time via row object: ${timeColumn} = ${timeValue}`)
            }
          }
          
          // Save the changes
          await sheet.saveUpdatedCells()
          console.log(`💾 Saved changes to Google Sheets`)
          
          return true
        } catch (saveError) {
          console.error(`❌ Error saving to Google Sheets:`, saveError)
          return false
        }
      } else {
        console.error(`❌ Invalid row number: ${data.row}. Available rows: ${rows.length + 1}`)
        return false
      }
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