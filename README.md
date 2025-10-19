# AZ Attendance System

Hệ thống điểm danh thông minh cho trung tâm học lái xe AZ

## 🎯 Tính năng

- ✅ Xác thực học viên qua CCCD hoặc Số điện thoại
- ✅ Điểm danh bằng mã 6 số cho từng phiên học
- ✅ Đồng bộ real-time dữ liệu với Google Sheets
- ✅ Dashboard quản lý phiên điểm danh
- ✅ WebSocket cho cập nhật real-time
- ✅ Bảo mật dữ liệu cá nhân
- ✅ **Hỗ trợ nhiều định dạng số điện thoại** (có/không có số 0 ở đầu)
- ✅ **Đọc dữ liệu Google Sheets chính xác** với nhiều định dạng cột
- ✅ **Tích hợp AI Chat** hỗ trợ học viên 24/7
- ✅ **Tự động tạo nội dung** cho website và mạng xã hội
- ✅ **Quản lý Vật chất/Tài liệu** hiệu quả
- ✅ **Hệ thống Multi-tenancy** hỗ trợ nhiều trung tâm

## 🏗️ Kiến trúc

- **Frontend**: Next.js 15 + Tailwind CSS + Shadcn/UI
- **Backend**: Next.js API Routes + Prisma (SQLite)
- **Real-time**: Socket.io
- **Database**: SQLite với Prisma ORM
- **External**: Google Sheets API
- **AI Integration**: Z.AI Web Dev SDK
- **Authentication**: NextAuth.js
- **State Management**: Zustand + TanStack Query

## 📱 Luồng hoạt động

1. **Admin tạo phiên điểm danh**
   - Truy cập `/admin`
   - Chọn khóa học và tạo phiên mới
   - Hệ thống tự tạo mã 6 số

2. **Học viên điểm danh**
   - Truy cập trang chủ `/`
   - Chọn khóa học
   - Nhập CCCD hoặc SĐT để xác thực (dữ liệu từ Google Sheets)
   - Nhập mã 6 số để điểm danh

3. **Hệ thống xử lý**
   - Xác thực học viên trong Google Sheets (KHÔNG DÙNG MOCK DATA)
   - **Chuẩn hóa số điện thoại** để hỗ trợ nhiều định dạng
   - Ghi nhận điểm danh
   - Đồng bộ với Google Sheets
   - Cập nhật real-time cho admin

4. **AI Chat Support**
   - Học viên có thể trò chuyện với AI 24/7
   - Tự động tạo nội dung học tập
   - Hỗ trợ trả lời câu hỏi phổ biến

5. **Quản lý Vật chất**
   - Theo dõi tài nguyên của trung tâm
   - Quản lý mượn/trả thiết bị
   - Báo cáo tồn kho tự động

## 🔗 API Endpoints

### Xác thực học viên
```
POST /api/auth/verify-student
Body: { khoa: string, cccd?: string, phone?: string }
```
**Hỗ trợ phone normalization**: `0971341138` và `971341138` đều được chấp nhận

### Điểm danh
```
POST /api/attendance
Body: { studentId: string, sessionId: string, code: string }
```

### Quản lý phiên (Admin)
```
GET /api/admin/sessions
POST /api/admin/sessions
POST /api/admin/sessions/[id]/end
```

### AI Chat
```
POST /api/ai/chat
Body: { message: string, context?: string }
```

### Quản lý Vật chất
```
GET /api/materials
POST /api/materials
PUT /api/materials/[id]
DELETE /api/materials/[id]
```

### Multi-tenancy
```
GET /api/centers
POST /api/centers
GET /api/centers/[id]/students
```

### Test kết nối và debug
```
POST /api/admin/test-connection
POST /api/admin/sheet-info?khoa=K15
POST /api/test-phone
Body: { khoa: string, phone: string }
```

## 🗄️ Database Schema

### Student
- id, name, khoa, cccd, phone, googleSheetRow, centerId
- CCCD và Phone là unique toàn hệ thống
- Cache từ Google Sheets để tăng performance

### Session
- id, khoa, attendanceCode, isActive, startTime, endTime, centerId

### Attendance
- id, studentId, sessionId, checkedAt, syncStatus
- Unique constraint: [studentId, sessionId]

### Center (Multi-tenancy)
- id, name, code, address, phone, settings
- Hỗ trợ nhiều trung tâm trong cùng hệ thống

### Material
- id, name, type, quantity, centerId, status
- Quản lý vật chất, tài nguyên

### AIConversation
- id, userId, message, response, context, createdAt
- Lịch sử trò chuyện với AI

## 🔐 Bảo mật

- CCCD và SĐT được ẩn trên UI (chỉ hiển thị 3-4 số cuối)
- Không log thông tin cá nhân đầy đủ
- Mã điểm danh 6 số ngẫu nhiên
- Session có thời hạn rõ ràng
- Multi-tenancy isolation
- API rate limiting
- Authentication & Authorization

## 🚀 Cài đặt

1. Cài đặt dependencies:
```bash
npm install
```

2. Setup database:
```bash
npm run db:push
```

3. Cấu hình environment variables:
```env
GOOGLE_SHEET_ID=your_sheet_id
GOOGLE_SERVICE_ACCOUNT_EMAIL=your_email
GOOGLE_PRIVATE_KEY=your_private_key
DATABASE_URL=file:./dev.db
NEXTAUTH_SECRET=your_secret
Z_AI_API_KEY=your_z_ai_key
```

4. **QUAN TRỌNG**: Chia sẻ Google Sheet với service account
   - Mở Google Sheet
   - Share với email service account
   - Cấp quyền Editor

5. Chạy development server:
```bash
npm run dev
```

## 📊 Dữ liệu thực

Hệ thống **CHỈ** sử dụng dữ liệu thực từ Google Sheets:
- Không có mock data
- Tất cả học viên phải có trong Google Sheet
- Xác thực 100% từ Google Sheets
- Database chỉ dùng để cache (tăng performance)

## 🎨 UI/UX

- Phong cách minimal, hiện đại
- Card đơn giản, typography rõ ràng
- Responsive design
- ChatGPT-inspired interface
- Không sidebar, tập trung vào nội dung chính
- Dark/Light mode support
- Real-time notifications

## 🔄 Real-time Updates

- WebSocket connection cho admin dashboard
- Cập nhật attendance real-time
- Session status notifications
- Connection status indicators
- AI chat responses streaming

## 🤖 AI Integration

### Features
- **24/7 Chat Support**: Hỗ trợ học viên mọi lúc
- **Content Generation**: Tự động tạo nội dung học tập
- **Smart Recommendations**: Gợi ý lộ trình học tập
- **Q&A Automation**: Trả lời câu hỏi phổ biến

### Usage
```typescript
// Chat with AI
const response = await fetch('/api/ai/chat', {
  method: 'POST',
  body: JSON.stringify({
    message: "Làm thế nào để thi bằng B2?",
    context: "student_learning"
  })
});
```

## 🏢 Multi-tenancy

Hệ thống hỗ trợ nhiều trung tâm học lái xe:
- **Isolation**: Dữ liệu mỗi trung tâm riêng biệt
- **Customization**: Cấu hình riêng cho mỗi trung tâm
- **Scalability**: Dễ dàng mở rộng thêm trung tâm
- **Central Management**: Quản lý tập trung từ admin panel

## 📦 Material Management

Quản lý tài nguyên và vật chất:
- **Inventory Tracking**: Theo dõi tồn kho
- **Borrow/Return**: Quản lý mượn/trả thiết bị
- **Maintenance**: Lịch sử bảo trì
- **Reports**: Báo cáo tự động

## 📊 Google Sheets Integration

### 🔧 **Cách xử lý dữ liệu đã được cải tiến**

#### **1. Đọc dữ liệu từ Google Sheets**
- **Sử dụng cả `_rawData` và `row[header]`** để đảm bảo đọc được dữ liệu
- **Hỗ trợ nhiều định dạng cột**:
  - Tên: `HỌ VÀ TÊN`, `Họ tên`, `Tên`, `Name`, `Họ và tên`, `Full Name`
  - CCCD: `CCCD`, `Căn cước`, `CMND/CCCD`, `CMND`, `Căn cước công dân`, `Identity Card`, `ID Card`
  - SĐT: `SĐT`, `Điện thoại`, `Phone`, `Số điện thoại`, `Mobile`, `Contact`

#### **2. Phone Number Normalization**
- **Chuẩn hóa số điện thoại** khi so khớp:
  ```typescript
  const normalizePhone = (phone: string): string => {
    const cleaned = phone.replace(/\D/g, '')
    return cleaned.startsWith('0') ? cleaned.substring(1) : cleaned
  }
  ```
- **Hỗ trợ cả hai định dạng**:
  - Có số 0 ở đầu: `0971341138`
  - Không có số 0 ở đầu: `971341138`

#### **3. Database Query Enhancement**
- **Tìm kiếm thông minh** với nhiều điều kiện:
  ```typescript
  OR: [
    { phone: phone }, // exact match
    { phone: normalizedPhone }, // normalized match
    { phone: { contains: normalizedPhone } } // partial match
  ]
  ```

#### **4. Các hàm đã được cập nhật**
- ✅ `findStudent()` - Tìm kiếm học viên với phone normalization
- ✅ `getSheetInfo()` - Đọc thông tin sheet với improved data access
- ✅ `syncAttendance()` - Ghi dữ liệu điểm danh (đã hoạt động tốt)
- ✅ `/api/auth/verify-student` - API xác thực với phone normalization
- ✅ `/api/test-phone` - API debug với detailed phone info

### 🎯 **Kết quả kiểm tra**
```
✅ 0971341138 → Tìm thấy "MAI NGUYỄN NGỌC DUYÊN"
✅ 971341138 → Tìm thấy "MAI NGUYỄN NGỌC DUYÊN"  
✅ 971275754 → Tìm thấy "TRẦN VĂN THANH"
✅ 0988680670 → Tìm thấy "ĐÀO ANH KHOA"
```

### 📋 **Các định dạng Google Sheets được hỗ trợ**
- **Tên sheet**: `K15`, `Khóa 15`, `KHÓA 15`
- **Cột dữ liệu**: Tự động nhận diện nhiều định dạng khác nhau
- **Số điện thoại**: Tự động chuẩn hóa khi so khớp

### 🔄 **Luồng xử lý dữ liệu**
1. **Input từ user** → Chuẩn hóa phone number
2. **Tìm trong database cache** → Multi-condition query
3. **Nếu không có** → Tìm trong Google Sheets với improved data access
4. **Nếu tìm thấy** → Cache vào database và trả về kết quả
5. **Điểm danh** → Đồng bộ với Google Sheets

## 🐛 **Debug và Troubleshooting**

### **Test connection**
```bash
curl -X POST http://localhost:3000/api/admin/test-connection
```

### **Test phone number**
```bash
curl -X POST http://localhost:3000/api/test-phone \
  -H "Content-Type: application/json" \
  -d '{"khoa": "K15", "phone": "0971341138"}'
```

### **Check sheet info**
```bash
curl "http://localhost:3000/api/admin/sheet-info?khoa=K15"
```

### **Common Issues**
- **Số điện thoại không tìm thấy**: Thử cả có và không có số 0 ở đầu
- **Sheet không tìm thấy**: Kiểm tra tên sheet (K15, Khóa 15, KHÓA 15)
- **Dữ liệu undefined**: Kiểm tra headers trong Google Sheet
- **Permission denied**: Kiểm tra lại quyền chia sẻ Google Sheet

## 🚀 **Deployment**

### **Development**
```bash
npm run dev
```

### **Production**
```bash
npm run build
npm start
```

### **Docker**
```dockerfile
FROM node:18-alpine
WORKDIR /app
COPY package*.json ./
RUN npm ci --only=production
COPY . .
RUN npm run build
EXPOSE 3000
CMD ["npm", "start"]
```

## 📈 **Performance**

- **Database caching**: Giảm API calls đến Google Sheets
- **WebSocket optimization**: Real-time updates với minimal overhead
- **AI response streaming**: Tối ưu trải nghiệm chat
- **Lazy loading**: Components chỉ load khi cần thiết

## 🔧 **Development Guidelines**

### **Code Style**
- TypeScript strict mode
- ESLint + Prettier
- Conventional commits
- Component-driven development

### **Testing**
- Unit tests với Jest
- Integration tests cho API
- E2E tests với Playwright
- Manual testing checklist

### **Contributing**
1. Fork repository
2. Create feature branch
3. Make changes với tests
4. Submit pull request

## 📞 **Support**

- **Documentation**: README.md + Wiki
- **Issues**: GitHub Issues
- **Discussions**: GitHub Discussions
- **Email**: support@az-driving.com

## 📄 **License**

MIT License - xem file [LICENSE](LICENSE) để biết chi tiết

---

**AZ Attendance System** - Hệ thống điểm danh thông minh cho tương lai! 🚗💨