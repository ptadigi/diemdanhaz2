'use client'

import { useState } from 'react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group'
import { Label } from '@/components/ui/label'
import { Badge } from '@/components/ui/badge'
import { Loader2, CheckCircle, User, Phone, CreditCard } from 'lucide-react'

interface Student {
  id: string
  name: string
  khoa: string
  cccd: string
  phone: string
  googleSheetRow?: number
}

interface VerificationResponse {
  ok: boolean
  student?: Student
  error?: string
}

interface AttendanceResponse {
  ok: boolean
  checkedAt?: string
  error?: string
}

export default function Home() {
  const [step, setStep] = useState<'course' | 'auth' | 'verify' | 'attendance' | 'success'>('course')
  const [khoa, setKhoa] = useState<string>('')
  const [authMethod, setAuthMethod] = useState<'cccd' | 'phone'>('cccd')
  const [authValue, setAuthValue] = useState<string>('')
  const [attendanceCode, setAttendanceCode] = useState<string>('')
  const [student, setStudent] = useState<Student | null>(null)
  const [loading, setLoading] = useState<boolean>(false)
  const [error, setError] = useState<string>('')

  const khoaOptions = ['K15', 'K16', 'K17', 'K18', 'K19', 'K20']

  const maskSensitiveInfo = (value: string, type: 'cccd' | 'phone'): string => {
    if (type === 'cccd') {
      return value.slice(0, 3) + 'xxxxxxx' + value.slice(-4)
    } else {
      return value.slice(0, 3) + 'xxxxx' + value.slice(-3)
    }
  }

  const handleVerifyStudent = async () => {
    if (!khoa || !authValue) {
      setError('Vui lòng nhập đầy đủ thông tin')
      return
    }

    setLoading(true)
    setError('')

    try {
      const response = await fetch('/api/auth/verify-student', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          khoa,
          [authMethod]: authValue,
        }),
      })

      const data: VerificationResponse = await response.json()

      if (data.ok && data.student) {
        setStudent(data.student)
        setStep('attendance')
      } else {
        setError(data.error || 'Không tìm thấy thông tin học viên')
      }
    } catch (err) {
      setError('Lỗi kết nối, vui lòng thử lại')
    } finally {
      setLoading(false)
    }
  }

  const handleAttendance = async () => {
    if (!student || !attendanceCode) {
      setError('Vui lòng nhập mã điểm danh')
      return
    }

    setLoading(true)
    setError('')

    try {
      const response = await fetch('/api/attendance', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          studentId: student.id,
          sessionId: 'current', // This would be dynamic in real implementation
          code: attendanceCode,
        }),
      })

      const data: AttendanceResponse = await response.json()

      if (data.ok) {
        setStep('success')
      } else {
        setError(data.error || 'Điểm danh thất bại')
      }
    } catch (err) {
      setError('Lỗi kết nối, vui lòng thử lại')
    } finally {
      setLoading(false)
    }
  }

  const resetForm = () => {
    setStep('course')
    setKhoa('')
    setAuthMethod('cccd')
    setAuthValue('')
    setAttendanceCode('')
    setStudent(null)
    setError('')
  }

  return (
    <div className="min-h-screen bg-gray-50 flex items-center justify-center p-4">
      <div className="w-full max-w-md">
        {/* Header */}
        <div className="text-center mb-8">
          <div className="inline-flex items-center justify-center w-16 h-16 bg-blue-100 rounded-full mb-4">
            <User className="w-8 h-8 text-blue-600" />
          </div>
          <h1 className="text-2xl font-semibold text-gray-900">AZ Attendance</h1>
          <p className="text-gray-600 mt-2">Hệ thống điểm danh thông minh</p>
          
          {/* Important Notice */}
          <div className="mt-4 p-3 bg-amber-50 border border-amber-200 rounded-lg max-w-sm mx-auto">
            <p className="text-xs text-amber-800">
              <strong>Lưu ý:</strong> Chỉ học viên có trong Google Sheet mới có thể điểm danh.
              Vui lòng liên hệ admin nếu không tìm thấy thông tin.
            </p>
          </div>
        </div>

        {/* Step 1: Course Selection */}
        {step === 'course' && (
          <Card className="shadow-sm border-0">
            <CardHeader className="pb-4">
              <CardTitle className="text-lg text-center">Chọn khóa học</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <Select value={khoa} onValueChange={setKhoa}>
                <SelectTrigger>
                  <SelectValue placeholder="Chọn khóa học của bạn" />
                </SelectTrigger>
                <SelectContent>
                  {khoaOptions.map((option) => (
                    <SelectItem key={option} value={option}>
                      Khóa {option}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <Button 
                onClick={() => setStep('auth')} 
                disabled={!khoa}
                className="w-full"
              >
                Tiếp tục
              </Button>
            </CardContent>
          </Card>
        )}

        {/* Step 2: Authentication Method */}
        {step === 'auth' && (
          <Card className="shadow-sm border-0">
            <CardHeader className="pb-4">
              <CardTitle className="text-lg text-center">Chọn phương thức xác thực</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <RadioGroup value={authMethod} onValueChange={(value) => setAuthMethod(value as 'cccd' | 'phone')}>
                <div className="flex items-center space-x-2 p-3 border rounded-lg cursor-pointer hover:bg-gray-50">
                  <RadioGroupItem value="cccd" id="cccd" />
                  <Label htmlFor="cccd" className="flex items-center space-x-2 cursor-pointer flex-1">
                    <CreditCard className="w-4 h-4" />
                    <span>Căn cước công dân</span>
                  </Label>
                </div>
                <div className="flex items-center space-x-2 p-3 border rounded-lg cursor-pointer hover:bg-gray-50">
                  <RadioGroupItem value="phone" id="phone" />
                  <Label htmlFor="phone" className="flex items-center space-x-2 cursor-pointer flex-1">
                    <Phone className="w-4 h-4" />
                    <span>Số điện thoại</span>
                  </Label>
                </div>
              </RadioGroup>
              
              <div className="flex space-x-2">
                <Button variant="outline" onClick={() => setStep('course')} className="flex-1">
                  Quay lại
                </Button>
                <Button onClick={() => setStep('verify')} className="flex-1">
                  Tiếp tục
                </Button>
              </div>
            </CardContent>
          </Card>
        )}

        {/* Step 3: Verification */}
        {step === 'verify' && (
          <Card className="shadow-sm border-0">
            <CardHeader className="pb-4">
              <CardTitle className="text-lg text-center">
                Nhập {authMethod === 'cccd' ? 'CCCD' : 'Số điện thoại'}
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div>
                <Label htmlFor="auth-input" className="text-sm text-gray-600 mb-2 block">
                  {authMethod === 'cccd' ? 'Số CCCD' : 'Số điện thoại'}
                </Label>
                <Input
                  id="auth-input"
                  type={authMethod === 'cccd' ? 'text' : 'tel'}
                  placeholder={authMethod === 'cccd' ? 'Nhập số CCCD' : 'Nhập số điện thoại'}
                  value={authValue}
                  onChange={(e) => setAuthValue(e.target.value)}
                  className="text-center"
                />
              </div>
              
              {error && (
                <div className="text-red-600 text-sm text-center bg-red-50 p-3 rounded-lg">
                  {error}
                </div>
              )}
              
              <div className="flex space-x-2">
                <Button variant="outline" onClick={() => setStep('auth')} className="flex-1">
                  Quay lại
                </Button>
                <Button 
                  onClick={handleVerifyStudent} 
                  disabled={loading || !authValue}
                  className="flex-1"
                >
                  {loading ? (
                    <>
                      <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                      Đang xác thực...
                    </>
                  ) : (
                    'Xác thực'
                  )}
                </Button>
              </div>
            </CardContent>
          </Card>
        )}

        {/* Step 4: Attendance */}
        {step === 'attendance' && student && (
          <Card className="shadow-sm border-0">
            <CardHeader className="pb-4">
              <CardTitle className="text-lg text-center">Điểm danh</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              {/* Student Info Card */}
              <div className="bg-green-50 border border-green-200 rounded-lg p-4">
                <div className="flex items-center space-x-3">
                  <CheckCircle className="w-5 h-5 text-green-600" />
                  <div>
                    <p className="font-medium text-green-900">{student.name}</p>
                    <p className="text-sm text-green-700">Khóa {student.khoa}</p>
                    <div className="flex space-x-4 mt-1">
                      <span className="text-xs text-green-600">
                        CCCD: {maskSensitiveInfo(student.cccd, 'cccd')}
                      </span>
                      <span className="text-xs text-green-600">
                        SĐT: {maskSensitiveInfo(student.phone, 'phone')}
                      </span>
                    </div>
                  </div>
                </div>
              </div>

              <div>
                <Label htmlFor="attendance-code" className="text-sm text-gray-600 mb-2 block">
                  Mã điểm danh 6 số
                </Label>
                <Input
                  id="attendance-code"
                  type="text"
                  placeholder="Nhập mã 6 số"
                  value={attendanceCode}
                  onChange={(e) => setAttendanceCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                  className="text-center text-lg font-mono"
                  maxLength={6}
                />
              </div>
              
              {error && (
                <div className="text-red-600 text-sm text-center bg-red-50 p-3 rounded-lg">
                  {error}
                </div>
              )}
              
              <div className="flex space-x-2">
                <Button variant="outline" onClick={resetForm} className="flex-1">
                  Hủy
                </Button>
                <Button 
                  onClick={handleAttendance} 
                  disabled={loading || attendanceCode.length !== 6}
                  className="flex-1"
                >
                  {loading ? (
                    <>
                      <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                      Đang điểm danh...
                    </>
                  ) : (
                    'Điểm danh'
                  )}
                </Button>
              </div>
            </CardContent>
          </Card>
        )}

        {/* Step 5: Success */}
        {step === 'success' && (
          <Card className="shadow-sm border-0">
            <CardContent className="pt-6">
              <div className="text-center space-y-4">
                <div className="inline-flex items-center justify-center w-16 h-16 bg-green-100 rounded-full">
                  <CheckCircle className="w-8 h-8 text-green-600" />
                </div>
                <div>
                  <h2 className="text-xl font-semibold text-gray-900">Điểm danh thành công!</h2>
                  <p className="text-gray-600 mt-2">
                    {student?.name} đã điểm danh thành công
                  </p>
                  <Badge variant="secondary" className="mt-2">
                    Khóa {student?.khoa}
                  </Badge>
                </div>
                <Button onClick={resetForm} className="w-full">
                  Điểm danh tiếp theo
                </Button>
              </div>
            </CardContent>
          </Card>
        )}
      </div>
    </div>
  )
}