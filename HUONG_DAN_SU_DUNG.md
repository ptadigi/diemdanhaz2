# Hướng dẫn sử dụng AZ Attendance System

## 🔧 Cấu hình hoàn tất!

Hệ thống đã được cấu hình với Google Sheet của bạn:
- **Sheet ID**: `1AKhYZrbgo7tq5ZrexHBeXJO_8hry8tWa1hJWWlu40JM`
- **Service Account**: `diemdanh@diemdanh-475214.iam.gserviceaccount.com`

## 📋 Bước quan trọng cần làm

### 1. Chia sẻ Google Sheet với Service Account
1. Mở Google Sheet: https://docs.google.com/spreadsheets/d/1AKhYZrbgo7tq5ZrexHBeXJO_8hry8tWa1hJWWlu40JM/edit
2. Click nút "Share" ở góc trên phải
3. Thêm email: `diemdanh@diemdanh-475214.iam.gserviceaccount.com`
4. Chọn quyền: **Editor**
5. Click "Send"

### 2. Kiểm tra cấu trúc Google Sheet
Đảm bảo sheet của bạn có các cột sau (có thể dùng tên khác):
- **Họ tên** hoặc **Tên** hoặc **Name**
- **CCCD** hoặc **Căn cước** hoặc **CMND/CCCD**
- **SĐT** hoặc **Điện thoại** hoặc **Phone**
- **Điểm danh** hoặc **Attendance** (để ghi ✅/❌)
- **Thời gian** hoặc **Time** (để ghi thời gian điểm danh)

### 3. Đặt tên các sheet theo khóa học
- `K15`, `K16`, `K17`, `K18`, `K19`, `K20`
- Hoặc `Khóa 15`, `Khóa 16`, etc.
- Hệ thống sẽ tự động tìm sheet phù hợp

## 🚀 Cách sử dụng

### Đối với Admin
1. Truy cập: `http://localhost:3000/admin`
2. **Tạo phiên điểm danh**:
   - Chọn khóa học (K15, K16, etc.)
   - Click "Tạo phiên Khóa [X]"
   - Hệ thống sẽ tạo mã 6 số tự động
3. **Theo dõi real-time**:
   - Xem danh sách học viên điểm danh
   - Kiểm tra trạng thái đồng bộ Google Sheets
4. **Kết thúc phiên**:
   - Click "Kết thúc" khi buổi học kết thúc

### Đối với Học viên
1. Truy cập: `http://localhost:3000`
2. **Chọn khóa học** của bạn
3. **Chọn phương thức xác thực**:
   - CCCD hoặc Số điện thoại
4. **Nhập thông tin** và click "Xác thực"
5. **Nhập mã 6 số** mà giáo viên cung cấp
6. **Click "Điểm danh"** và chờ xác nhận

## 📱 Dữ liệu thực

**QUAN TRỌNG**: Hệ thống **KHÔNG** sử dụng mock data!
- Tất cả học viên phải có trong Google Sheet
- Xác thực 100% từ Google Sheets
- Database chỉ dùng để cache (tăng performance)
- Nếu không tìm thấy trong Google Sheet → báo lỗi NOT_FOUND

## 🔍 Kiểm tra kết nối

1. **Test Google Sheets**:
   - Vào admin dashboard
   - Click "Test Connection"
   - Xem console log để biết kết quả

2. **Kiểm tra sheet info**:
   - Trong admin dashboard
   - Click "Kiểm tra sheet [Khoa]"
   - Xem thông tin sheet và headers
   - Kiểm tra xem hệ thống có tìm thấy học viên không

## 🛠️ Troubleshooting

### Lỗi "Sheet not found"
- Kiểm tra tên sheet có đúng format không
- Đảm bảo sheet tồn tại trong spreadsheet

### Lỗi "Missing Google Sheets configuration"
- Kiểm tra file .env đã có đủ thông tin chưa
- Restart server sau khi thay đổi .env

### Lỗi "Permission denied"
- Đảm bảo đã chia sẻ sheet với service account
- Kiểm tra quyền chia sẻ là "Editor"

### Lỗi "Column not found"
- Kiểm tra tên cột trong sheet
- Hệ thống hỗ trợ nhiều định dạng tên cột khác nhau

## 📊 Flow hoạt động

1. **Admin tạo phiên** → Mã 6 số được tạo
2. **Học viên xác thực** → Tìm trong Google Sheets
3. **Nhập mã điểm danh** → Xác thực và ghi nhận
4. **Đồng bộ Google Sheets** → Tự động cập nhật ✅ và thời gian
5. **Real-time update** → Admin thấy ngay lập tức

## 🎯 Tips

- **Mã điểm danh** có thể đọc to cho học viên hoặc hiển thị trên màn hình
- **Một học viên chỉ điểm danh 1 lần** mỗi phiên
- **Session có thời hạn** (mặc định 2 giờ)
- **Dữ liệu được ẩn** trên UI (chỉ hiện 3-4 số cuối CCCD/SĐT)
- **Admin có thể tạo nhiều phiên** cho các khóa khác nhau

Chúc bạn sử dụng hệ thống thành công! 🎉