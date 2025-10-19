const { googleSheetsService } = require('./src/lib/google-sheets.js');

async function testStudentSearch() {
  console.log('🧪 Testing student search functionality...');
  
  try {
    // Test connection
    console.log('1️⃣ Testing Google Sheets connection...');
    const connected = await googleSheetsService.testConnection();
    if (!connected) {
      console.error('❌ Failed to connect to Google Sheets');
      return;
    }
    console.log('✅ Connected to Google Sheets');
    
    // Test student search with phone
    console.log('2️⃣ Testing student search with phone...');
    const studentByPhone = await googleSheetsService.findStudent('K15', null, '0971341138');
    if (studentByPhone) {
      console.log('✅ Found student by phone:', studentByPhone);
    } else {
      console.log('❌ Student not found by phone');
    }
    
    // Test student search with CCCD (if we have a test CCCD)
    console.log('3️⃣ Testing student search with CCCD...');
    const studentByCCCD = await googleSheetsService.findStudent('K15', '123456789', null);
    if (studentByCCCD) {
      console.log('✅ Found student by CCCD:', studentByCCCD);
    } else {
      console.log('❌ Student not found by CCCD');
    }
    
    // Test attendance sync
    if (studentByPhone) {
      console.log('4️⃣ Testing attendance sync...');
      const syncResult = await googleSheetsService.syncAttendance({
        studentName: studentByPhone.name,
        khoa: studentByPhone.khoa,
        checkedAt: new Date().toISOString(),
        status: '✅',
        row: studentByPhone.row
      });
      
      if (syncResult) {
        console.log('✅ Attendance sync successful');
      } else {
        console.log('❌ Attendance sync failed');
      }
    }
    
  } catch (error) {
    console.error('❌ Test failed:', error);
  }
}

testStudentSearch();