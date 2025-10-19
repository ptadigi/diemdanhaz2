'use client'

import { useState } from 'react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Label } from '@/components/ui/label'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Badge } from '@/components/ui/badge'
import { Loader2, Search, CheckCircle, XCircle, AlertTriangle, User, Phone, CreditCard } from 'lucide-react'

interface TestResult {
  type: 'student-search' | 'attendance-sync'
  status: 'success' | 'error' | 'warning'
  message: string
  details?: any
  timestamp: string
}

export default function TestAttendancePage() {
  const [khoa, setKhoa] = useState<string>('K15')
  const [searchType, setSearchType] = useState<'cccd' | 'phone'>('phone')
  const [searchValue, setSearchValue] = useState<string>('0971341138')
  const [attendanceCode, setAttendanceCode] = useState<string>('123456')
  const [loading, setLoading] = useState<boolean>(false)
  const [results, setResults] = useState<TestResult[]>([])
  const [foundStudent, setFoundStudent] = useState<any>(null)

  const khoaOptions = ['K15', 'K16', 'K17', 'K18', 'K19', 'K20']

  const addResult = (result: TestResult) => {
    setResults(prev => [result, ...prev.slice(0, 9)]) // Keep last 10 results
  }

  const testStudentSearch = async () => {
    if (!khoa || !searchValue) {
      addResult({
        type: 'student-search',
        status: 'error',
        message: 'Vui lòng nhập đầy đủ thông tin tìm kiếm',
        timestamp: new Date().toISOString()
      })
      return
    }

    setLoading(true)
    setFoundStudent(null)

    try {
      const response = await fetch('/api/test/student-search', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          khoa,
          [searchType]: searchValue,
        }),
      })

      const data = await response.json()
      
      if (data.ok && data.student) {
        setFoundStudent(data.student)
        addResult({
          type: 'student-search',
          status: 'success',
          message: `Tìm thấy học viên: ${data.student.name}`,
          details: data.student,
          timestamp: new Date().toISOString()
        })
      } else {
        addResult({
          type: 'student-search',
          status: 'error',
          message: data.error || 'Không tìm thấy học viên',
          details: data,
          timestamp: new Date().toISOString()
        })
      }
    } catch (error) {
      addResult({
        type: 'student-search',
        status: 'error',
        message: 'Lỗi kết nối đến server',
        details: error,
        timestamp: new Date().toISOString()
      })
    } finally {
      setLoading(false)
    }
  }

  const testAttendanceSync = async () => {
    if (!foundStudent || !attendanceCode) {
      addResult({
        type: 'attendance-sync',
        status: 'error',
        message: 'Vui lòng tìm học viên và nhập mã điểm danh',
        timestamp: new Date().toISOString()
      })
      return
    }

    setLoading(true)

    try {
      const response = await fetch('/api/test/attendance-sync', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          student: foundStudent,
          attendanceCode,
        }),
      })

      const data = await response.json()
      
      if (data.ok) {
        addResult({
          type: 'attendance-sync',
          status: 'success',
          message: 'Điểm danh và đồng bộ Google Sheet thành công',
          details: data,
          timestamp: new Date().toISOString()
        })
      } else {
        addResult({
          type: 'attendance-sync',
          status: 'error',
          message: data.error || 'Điểm danh thất bại',
          details: data,
          timestamp: new Date().toISOString()
        })
      }
    } catch (error) {
      addResult({
        type: 'attendance-sync',
        status: 'error',
        message: 'Lỗi kết nối đến server',
        details: error,
        timestamp: new Date().toISOString()
      })
    } finally {
      setLoading(false)
    }
  }

  const testFullFlow = async () => {
    await testStudentSearch()
    // Wait a bit then test attendance
    setTimeout(() => {
      if (foundStudent) {
        testAttendanceSync()
      }
    }, 1000)
  }

  const clearResults = () => {
    setResults([])
    setFoundStudent(null)
  }

  const getStatusIcon = (status: TestResult['status']) => {
    switch (status) {
      case 'success':
        return <CheckCircle className="w-4 h-4 text-green-600" />
      case 'error':
        return <XCircle className="w-4 h-4 text-red-600" />
      case 'warning':
        return <AlertTriangle className="w-4 h-4 text-yellow-600" />
      default:
        return null
    }
  }

  const getStatusColor = (status: TestResult['status']) => {
    switch (status) {
      case 'success':
        return 'bg-green-50 border-green-200'
      case 'error':
        return 'bg-red-50 border-red-200'
      case 'warning':
        return 'bg-yellow-50 border-yellow-200'
      default:
        return 'bg-gray-50 border-gray-200'
    }
  }

  return (
    <div className="min-h-screen bg-gray-50 p-6">
      <div className="max-w-4xl mx-auto">
        <div className="mb-8">
          <h1 className="text-3xl font-bold text-gray-900">Test Attendance System</h1>
          <p className="text-gray-600 mt-2">Kiểm tra hệ thống điểm danh và đồng bộ Google Sheets</p>
        </div>

        {/* Test Configuration */}
        <Card className="mb-8">
          <CardHeader>
            <CardTitle>Cấu hình test</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <Label htmlFor="khoa">Khóa học</Label>
                <Select value={khoa} onValueChange={setKhoa}>
                  <SelectTrigger>
                    <SelectValue placeholder="Chọn khóa học" />
                  </SelectTrigger>
                  <SelectContent>
                    {khoaOptions.map((option) => (
                      <SelectItem key={option} value={option}>
                        Khóa {option}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div>
                <Label htmlFor="search-type">Kiểu tìm kiếm</Label>
                <Select value={searchType} onValueChange={(value: 'cccd' | 'phone') => setSearchType(value)}>
                  <SelectTrigger>
                    <SelectValue placeholder="Chọn kiểu tìm kiếm" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="phone">Số điện thoại</SelectItem>
                    <SelectItem value="cccd">CCCD</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div>
              <Label htmlFor="search-value">
                {searchType === 'cccd' ? 'Số CCCD' : 'Số điện thoại'}
              </Label>
              <Input
                id="search-value"
                type={searchType === 'cccd' ? 'text' : 'tel'}
                placeholder={searchType === 'cccd' ? 'Nhập số CCCD' : 'Nhập số điện thoại'}
                value={searchValue}
                onChange={(e) => setSearchValue(e.target.value)}
              />
            </div>

            <div>
              <Label htmlFor="attendance-code">Mã điểm danh</Label>
              <Input
                id="attendance-code"
                type="text"
                placeholder="Nhập mã 6 số"
                value={attendanceCode}
                onChange={(e) => setAttendanceCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                maxLength={6}
              />
            </div>

            <div className="flex space-x-2">
              <Button 
                onClick={testStudentSearch} 
                disabled={loading}
                variant="outline"
              >
                {loading ? (
                  <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                ) : (
                  <Search className="w-4 h-4 mr-2" />
                )}
                Tìm học viên
              </Button>
              
              <Button 
                onClick={testAttendanceSync} 
                disabled={loading || !foundStudent}
                variant="outline"
              >
                {loading ? (
                  <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                ) : (
                  <CheckCircle className="w-4 h-4 mr-2" />
                )}
                Test điểm danh
              </Button>

              <Button 
                onClick={testFullFlow} 
                disabled={loading}
                className="flex-1"
              >
                {loading ? (
                  <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                ) : (
                  'Test hoàn chỉnh'
                )}
              </Button>

              <Button 
                onClick={clearResults} 
                variant="outline"
                disabled={loading}
              >
                Xóa kết quả
              </Button>
            </div>
          </CardContent>
        </Card>

        {/* Found Student Info */}
        {foundStudent && (
          <Card className="mb-8">
            <CardHeader>
              <CardTitle className="flex items-center space-x-2">
                <User className="w-5 h-5 text-green-600" />
                <span>Học viên tìm thấy</span>
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="bg-green-50 border border-green-200 rounded-lg p-4">
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <div>
                    <p className="text-sm text-gray-600">Họ tên</p>
                    <p className="font-medium">{foundStudent.name}</p>
                  </div>
                  <div>
                    <p className="text-sm text-gray-600">Khóa</p>
                    <p className="font-medium">{foundStudent.khoa}</p>
                  </div>
                  <div>
                    <p className="text-sm text-gray-600">Dòng</p>
                    <p className="font-medium">{foundStudent.row}</p>
                  </div>
                  <div>
                    <p className="text-sm text-gray-600">CCCD</p>
                    <p className="font-medium">{foundStudent.cccd || 'N/A'}</p>
                  </div>
                  <div>
                    <p className="text-sm text-gray-600">SĐT</p>
                    <p className="font-medium">{foundStudent.phone || 'N/A'}</p>
                  </div>
                  <div>
                    <p className="text-sm text-gray-600">Trạng thái</p>
                    <Badge variant="default">Sẵn sàng điểm danh</Badge>
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>
        )}

        {/* Test Results */}
        <div className="space-y-4">
          <h2 className="text-xl font-semibold text-gray-900">Kết quả test</h2>
          
          {results.length === 0 ? (
            <Card>
              <CardContent className="pt-6">
                <div className="text-center text-gray-500">
                  <Search className="w-12 h-12 mx-auto mb-4 text-gray-400" />
                  <p>Chưa có kết quả test.</p>
                  <p className="text-sm">Nhấn "Test hoàn chỉnh" để bắt đầu.</p>
                </div>
              </CardContent>
            </Card>
          ) : (
            results.map((result, index) => (
              <Card key={index} className={`border ${getStatusColor(result.status)}`}>
                <CardContent className="p-4">
                  <div className="flex items-start space-x-3">
                    {getStatusIcon(result.status)}
                    <div className="flex-1">
                      <div className="flex items-center justify-between">
                        <h3 className="font-medium text-gray-900">
                          {result.type === 'student-search' ? 'Tìm kiếm học viên' : 'Đồng bộ điểm danh'}
                        </h3>
                        <Badge variant={result.status === 'success' ? 'default' : 'destructive'}>
                          {result.status}
                        </Badge>
                      </div>
                      <p className="text-sm text-gray-600 mt-1">{result.message}</p>
                      {result.details && (
                        <details className="mt-2">
                          <summary className="text-xs text-blue-600 cursor-pointer">Xem chi tiết</summary>
                          <pre className="text-xs text-gray-500 mt-1 bg-gray-100 p-2 rounded overflow-x-auto">
                            {JSON.stringify(result.details, null, 2)}
                          </pre>
                        </details>
                      )}
                      <p className="text-xs text-gray-400 mt-2">
                        {new Date(result.timestamp).toLocaleString('vi-VN')}
                      </p>
                    </div>
                  </div>
                </CardContent>
              </Card>
            ))
          )}
        </div>
      </div>
    </div>
  )
}