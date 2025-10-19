'use client'

import { useState, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Loader2, Play, Square, Users, CheckCircle, Clock, Wifi, WifiOff, LogOut, RefreshCw, Shield } from 'lucide-react'
import { io, Socket } from 'socket.io-client'

interface Session {
  id: string
  khoa: string
  attendanceCode: string
  isActive: boolean
  startTime: string
  endTime: string
  attendanceCount: number
  recentAttendances: Array<{
    id: string
    studentName: string
    checkedAt: string
    syncStatus: string
  }>
}

interface AttendanceUpdate {
  studentId: string
  studentName: string
  khoa: string
  sessionId: string
  checkedAt: string
  timestamp: string
}

export default function AdminDashboard() {
  const router = useRouter()
  const [sessions, setSessions] = useState<Session[]>([])
  const [selectedKhoa, setSelectedKhoa] = useState<string>('all')
  const [loading, setLoading] = useState<boolean>(false)
  const [connected, setConnected] = useState<boolean>(false)
  const [realTimeUpdates, setRealTimeUpdates] = useState<AttendanceUpdate[]>([])
  const [wsConnection, setWsConnection] = useState<Socket | null>(null)
  const [mounted, setMounted] = useState<boolean>(false)
  const [khoaOptions, setKhoaOptions] = useState<string[]>(['K15', 'K16', 'K17', 'K18', 'K19', 'K20'])
  const [user, setUser] = useState<any>(null)
  const [authError, setAuthError] = useState<string>('')

  // Check authentication and load data
  useEffect(() => {
    setMounted(true)
    checkAuthentication()
  }, [])

  const checkAuthentication = async () => {
    const token = localStorage.getItem('admin_token')
    const userData = localStorage.getItem('admin_user')
    
    if (!token || !userData) {
      router.push('/admin/login')
      return
    }

    try {
      // Verify token with server
      const response = await fetch('/api/admin/auth/verify', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ token }),
      })

      const data = await response.json()
      
      if (data.ok) {
        setUser(data.user)
        loadKhoaList()
      } else {
        setAuthError('Session expired. Please login again.')
        setTimeout(() => {
          localStorage.removeItem('admin_token')
          localStorage.removeItem('admin_user')
          router.push('/admin/login')
        }, 2000)
      }
    } catch (error) {
      setAuthError('Authentication error. Please login again.')
      setTimeout(() => {
        localStorage.removeItem('admin_token')
        localStorage.removeItem('admin_user')
        router.push('/admin/login')
      }, 2000)
    }
  }

  const testKhoaAPI = async () => {
    try {
      console.log('🧪 Testing khoa API...')
      const response = await fetch('/api/admin/khoa-list')
      console.log('📡 Response status:', response.status)
      
      const data = await response.json()
      console.log('📊 Full API response:', data)
      
      alert(`API Test Result:\nStatus: ${response.status}\nOK: ${data.ok}\nKhoa List: ${data.khoaList?.join(', ') || 'None'}\nError: ${data.error || 'None'}\nAll Titles: ${data.allTitles?.join(', ') || 'None'}`)
    } catch (error) {
      console.error('❌ API test failed:', error)
      alert(`API test failed: ${error}`)
    }
  }

  const loadKhoaList = async () => {
    try {
      console.log('🔄 Loading khoa list from Google Sheets...')
      const response = await fetch('/api/admin/khoa-list')
      const data = await response.json()
      
      console.log('📊 API Response:', data)
      
      if (data.ok && data.khoaList.length > 0) {
        setKhoaOptions(data.khoaList)
        console.log('✅ Loaded khoa list from Google Sheets:', data.khoaList)
        console.log('📋 All sheet titles:', data.allTitles || 'Not provided')
        
        // Show success message
        alert(`✅ Loaded ${data.khoaList.length} khoa from Google Sheets: ${data.khoaList.join(', ')}`)
      } else {
        console.log('❌ Using fallback khoa list. API response:', data)
        alert(`❌ Failed to load from Google Sheets. Using fallback list. Error: ${data.error || 'Unknown error'}`)
      }
    } catch (error) {
      console.error('❌ Failed to load khoa list:', error)
      alert('❌ Network error loading khoa list. Check console for details.')
    }
  }

  const handleLogout = () => {
    localStorage.removeItem('admin_token')
    localStorage.removeItem('admin_user')
    router.push('/admin/login')
  }

  useEffect(() => {
    if (!mounted || !user) return
    
    fetchSessions()
    setupWebSocket()
    testConnection()
  }, [mounted, user])

  // Reconnect Socket.IO when khoa options change
  useEffect(() => {
    if (mounted && user && wsConnection && khoaOptions.length > 0) {
      console.log('🔄 Khoa options changed, rejoining rooms...')
      khoaOptions.forEach(khoa => {
        wsConnection.emit('join-khoa', khoa)
        console.log(`📡 Re-joined khoa ${khoa}`)
      })
    }
  }, [khoaOptions, mounted, user, wsConnection])

  useEffect(() => {
    if (mounted) {
      fetchSessions()
    }
  }, [selectedKhoa, mounted])

  useEffect(() => {
    // Cleanup function
    return () => {
      if (wsConnection) {
        wsConnection.disconnect()
      }
    }
  }, [wsConnection])

  const setupWebSocket = () => {
    if (!mounted || !user) return
    
    try {
      // Close existing connection if any
      if (wsConnection) {
        wsConnection.disconnect()
        console.log('🔌 Closed existing Socket.IO connection')
      }
      
      console.log('🔄 Attempting to connect Socket.IO...')
      console.log('👤 User authenticated:', user.email)
      console.log('🌐 Socket.IO URL:', `${window.location.origin}/api/socketio`)
      
      // Use Socket.IO client with robust configuration
      const socket = io(window.location.origin, {
        path: '/api/socketio',
        transports: ['websocket', 'polling'], // Add polling as fallback
        forceNew: true,
        timeout: 20000,
        reconnection: true,
        reconnectionAttempts: 10, // Increase attempts
        reconnectionDelay: 1000,
        reconnectionDelayMax: 5000,
        maxHttpBufferSize: 1e8, // 100 MB
        upgrade: true, // Allow transport upgrades
        rememberUpgrade: true, // Remember successful transport
        autoConnect: true, // Auto connect on creation
      })
      
      socket.on('connect', () => {
        setConnected(true)
        console.log('✅ Socket.IO connected successfully:', socket.id)
        console.log('📊 Transport used:', socket.conn.transport.name)
        
        // Admin joins all rooms to monitor all khoa
        console.log('👥 Joining khoa rooms:', khoaOptions)
        khoaOptions.forEach(khoa => {
          socket.emit('join-khoa', khoa)
          console.log(`📡 Sent join-khoa for ${khoa}`)
        })
      })
      
      socket.on('connected', (data) => {
        console.log('🎉 Welcome message from server:', data)
      })
      
      // Add transport event listeners
      socket.io.on('open', () => {
        console.log('🔗 Transport opened')
      })
      
      socket.io.on('close', (reason) => {
        console.log('🔗 Transport closed:', reason)
      })
      
      socket.io.on('error', (error) => {
        console.error('❌ Transport error:', error.message)
      })
      
      socket.io.on('upgrade', () => {
        console.log('🔄 Transport upgraded')
      })
      
      socket.on('pong', (data) => {
        console.log('🏓 Pong received from server:', data)
      })
      
      socket.on('attendance-update', (data: AttendanceUpdate) => {
        console.log('📝 Received attendance update:', data)
        setRealTimeUpdates(prev => [data, ...prev.slice(0, 9)]) // Keep last 10 updates
        fetchSessions() // Refresh sessions data
      })
      
      socket.on('session-status', (data) => {
        console.log('🔄 Received session status update:', data)
        fetchSessions() // Refresh sessions data
      })
      
      socket.on('disconnect', (reason) => {
        setConnected(false)
        console.log('❌ Socket.IO disconnected:', reason)
        console.log('📊 Was the disconnect intentional:', reason === 'io client disconnect')
        
        // Try to reconnect if user is still authenticated and disconnect wasn't intentional
        if (user && reason !== 'io client disconnect' && reason !== 'client namespace disconnect') {
          console.log('🔄 Attempting to reconnect...')
          setTimeout(() => {
            if (mounted && user) {
              setupWebSocket()
            }
          }, 3000)
        }
      })
      
      socket.on('connect_error', (error) => {
        console.error('❌ Socket.IO connection error:', error.message)
        console.error('❌ Error type:', error.type)
        console.error('❌ Error description:', error.description)
        console.error('❌ Error context:', error.context)
        setConnected(false)
        
        // Try to reconnect if user is still authenticated
        if (user) {
          console.log('🔄 Will attempt reconnection...')
        }
      })
      
      socket.on('reconnect', (attemptNumber) => {
        console.log('🔄 Socket.IO reconnected after', attemptNumber, 'attempts')
        setConnected(true)
      })
      
      socket.on('reconnect_attempt', (attemptNumber) => {
        console.log('🔄 Reconnection attempt', attemptNumber)
      })
      
      socket.on('reconnect_failed', () => {
        console.error('❌ Socket.IO reconnection failed')
        setConnected(false)
      })
      
      setWsConnection(socket)
      
      return () => {
        socket.disconnect()
      }
    } catch (error) {
      console.error('❌ Failed to setup Socket.IO:', error)
      setConnected(false)
    }
  }

  const testSocketConnection = () => {
    if (wsConnection) {
      console.log('🏓 Testing socket connection...')
      wsConnection.emit('ping', { 
        timestamp: new Date().toISOString(),
        user: user.email
      })
    } else {
      console.log('❌ No socket connection available')
      alert('❌ No Socket.IO connection available')
    }
  }

  const testConnection = async () => {
    try {
      const response = await fetch('/api/admin/test-connection', {
        method: 'POST',
      })
      const result = await response.json()
      console.log('Google Sheets connection:', result)
    } catch (error) {
      console.error('Connection test failed:', error)
    }
  }

  const checkSheetInfo = async (khoa: string) => {
    try {
      const response = await fetch(`/api/admin/sheet-info?khoa=${khoa}`)
      const result = await response.json()
      console.log(`Sheet info for ${khoa}:`, result)
      return result
    } catch (error) {
      console.error('Sheet info check failed:', error)
      return null
    }
  }

  const fetchSessions = async () => {
    setLoading(true)
    try {
      const params = new URLSearchParams()
      if (selectedKhoa && selectedKhoa !== 'all') params.append('khoa', selectedKhoa)
      
      const response = await fetch(`/api/admin/sessions?${params}`)
      const data = await response.json()
      
      console.log('Fetched sessions:', data) // Debug log
      
      if (data.ok) {
        setSessions(data.sessions)
      } else {
        console.error('Failed to fetch sessions:', data.error)
      }
    } catch (error) {
      console.error('Error fetching sessions:', error)
    } finally {
      setLoading(false)
    }
  }

  const createSession = async (khoa: string) => {
    setLoading(true)
    try {
      const response = await fetch('/api/admin/sessions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ khoa }),
      })
      
      const data = await response.json()
      console.log('Created session:', data) // Debug log
      
      if (data.ok) {
        fetchSessions()
      } else {
        console.error('Failed to create session:', data.error)
      }
    } catch (error) {
      console.error('Error creating session:', error)
    } finally {
      setLoading(false)
    }
  }

  const endSession = async (sessionId: string) => {
    setLoading(true)
    try {
      const response = await fetch(`/api/admin/sessions/${sessionId}/end`, {
        method: 'POST',
      })
      
      const data = await response.json()
      if (data.ok) {
        fetchSessions()
      }
    } catch (error) {
      console.error('Error ending session:', error)
    } finally {
      setLoading(false)
    }
  }

  const formatTime = (dateString: string) => {
    // Use consistent formatting to avoid hydration mismatches
    const date = new Date(dateString)
    return date.toLocaleTimeString('en-US', {
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    })
  }

  const formatDate = (dateString: string) => {
    // Use consistent formatting to avoid hydration mismatches
    const date = new Date(dateString)
    return date.toLocaleDateString('en-US', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
    })
  }

  if (!mounted) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <Loader2 className="w-8 h-8 animate-spin" />
      </div>
    )
  }

  if (authError) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center p-4">
        <Alert variant="destructive" className="max-w-md">
          <AlertDescription>{authError}</AlertDescription>
        </Alert>
      </div>
    )
  }

  if (!user) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <Loader2 className="w-8 h-8 animate-spin" />
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-gray-50 p-6">
      <div className="max-w-7xl mx-auto">
        {/* Header */}
        <div className="mb-8 flex items-center justify-between">
          <div>
            <h1 className="text-3xl font-bold text-gray-900">Admin Dashboard</h1>
            <p className="text-gray-600 mt-2">Quản lý phiên điểm danh và theo dõi real-time</p>
            <p className="text-sm text-gray-500 mt-1">Welcome, {user.email}</p>
          </div>
          <div className="flex items-center space-x-4">
            <Button 
              onClick={() => testSocketConnection()} 
              variant="outline" 
              size="sm"
              disabled={!connected}
            >
              <Wifi className={`w-4 h-4 mr-2 ${connected ? 'text-green-600' : 'text-red-600'}`} />
              Test Socket
            </Button>
            <Button 
              onClick={() => testKhoaAPI()} 
              variant="outline" 
              size="sm"
              disabled={loading}
            >
              <RefreshCw className={`w-4 h-4 mr-2 ${loading ? 'animate-spin' : ''}`} />
              Test API
            </Button>
            <Button 
              onClick={() => loadKhoaList()} 
              variant="outline" 
              size="sm"
              disabled={loading}
            >
              <RefreshCw className={`w-4 h-4 mr-2 ${loading ? 'animate-spin' : ''}`} />
              Reload Khoa
            </Button>
            <Button 
              onClick={handleLogout} 
              variant="outline" 
              size="sm"
            >
              <LogOut className="w-4 h-4 mr-2" />
              Logout
            </Button>
          </div>
        </div>

        {/* Connection Status */}
        <div className="grid grid-cols-1 md:grid-cols-4 gap-6 mb-8">
          <Card>
            <CardContent className="p-4">
              <div className="flex items-center space-x-3">
                {mounted && connected ? (
                  <Wifi className="w-5 h-5 text-green-600" />
                ) : (
                  <WifiOff className="w-5 h-5 text-red-600" />
                )}
                <div>
                  <p className="text-sm font-medium">Socket.IO</p>
                  <p className="text-xs text-gray-600">
                    {mounted ? (connected ? 'Đã kết nối' : 'Mất kết nối') : 'Đang kiểm tra...'}
                  </p>
                  {wsConnection && (
                    <p className="text-xs text-gray-500">
                      ID: {wsConnection.id || 'Unknown'}
                    </p>
                  )}
                </div>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="p-4">
              <div className="flex items-center space-x-3">
                <Users className="w-5 h-5 text-blue-600" />
                <div>
                  <p className="text-sm font-medium">Tổng phiên</p>
                  <p className="text-xs text-gray-600">{sessions.length} phiên</p>
                </div>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="p-4">
              <div className="flex items-center space-x-3">
                <CheckCircle className="w-5 h-5 text-green-600" />
                <div>
                  <p className="text-sm font-medium">Đang hoạt động</p>
                  <p className="text-xs text-gray-600">
                    {sessions.filter(s => s.isActive).length} phiên
                  </p>
                </div>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="p-4">
              <div className="flex items-center space-x-3">
                <Shield className="w-5 h-5 text-purple-600" />
                <div>
                  <p className="text-sm font-medium">Khoa Available</p>
                  <p className="text-xs text-gray-600">{khoaOptions.length} khóa</p>
                  <p className="text-xs text-gray-500">{khoaOptions.join(', ')}</p>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Session Management */}
          <div className="lg:col-span-2">
            <Card>
              <CardHeader>
                <div className="flex items-center justify-between">
                  <CardTitle>Quản lý phiên điểm danh</CardTitle>
                  <div className="flex items-center space-x-2">
                    <Select value={selectedKhoa} onValueChange={setSelectedKhoa}>
                      <SelectTrigger className="w-32">
                        <SelectValue placeholder="Tất cả" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="all">Tất cả</SelectItem>
                        {khoaOptions.map(khoa => (
                          <SelectItem key={khoa} value={khoa}>
                            Khóa {khoa}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <Button 
                      onClick={() => fetchSessions()} 
                      variant="outline" 
                      size="sm"
                    >
                      <Loader2 className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
                    </Button>
                  </div>
                </div>
              </CardHeader>
              <CardContent>
                {!mounted || loading ? (
                  <div className="flex justify-center py-8">
                    <Loader2 className="w-8 h-8 animate-spin" />
                  </div>
                ) : sessions.length === 0 ? (
                  <div className="text-center py-8 text-gray-500">
                    <p>Chưa có phiên điểm danh nào</p>
                    <p className="text-sm mt-2">Chọn khóa học và tạo phiên mới</p>
                  </div>
                ) : (
                  <div className="space-y-4">
                    {sessions.map((session) => (
                      <div key={session.id} className="border rounded-lg p-4">
                        <div className="flex items-center justify-between mb-3">
                          <div className="flex items-center space-x-3">
                            <Badge variant={session.isActive ? "default" : "secondary"}>
                              {session.isActive ? 'Đang hoạt động' : 'Đã kết thúc'}
                            </Badge>
                            <span className="font-medium">Khóa {session.khoa}</span>
                            <span className="text-sm text-gray-600">
                              Mã: <code className="bg-gray-100 px-2 py-1 rounded">{session.attendanceCode}</code>
                            </span>
                          </div>
                          <div className="flex items-center space-x-2">
                            {mounted && session.isActive && (
                              <Button
                                onClick={() => endSession(session.id)}
                                variant="outline"
                                size="sm"
                              >
                                <Square className="w-4 h-4 mr-1" />
                                Kết thúc
                              </Button>
                            )}
                          </div>
                        </div>
                        
                        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-sm">
                          <div>
                            <p className="text-gray-600">Bắt đầu</p>
                            <p className="font-medium">{mounted ? formatTime(session.startTime) : 'Loading...'}</p>
                          </div>
                          <div>
                            <p className="text-gray-600">Kết thúc</p>
                            <p className="font-medium">{mounted ? formatTime(session.endTime) : 'Loading...'}</p>
                          </div>
                          <div>
                            <p className="text-gray-600">Điểm danh</p>
                            <p className="font-medium">{session.attendanceCount} học viên</p>
                          </div>
                          <div>
                            <p className="text-gray-600">Ngày</p>
                            <p className="font-medium">{mounted ? formatDate(session.startTime) : 'Loading...'}</p>
                          </div>
                        </div>

                        {session.recentAttendances.length > 0 && (
                          <div className="mt-3 pt-3 border-t">
                            <p className="text-sm text-gray-600 mb-2">Điểm danh gần đây:</p>
                            <div className="space-y-1">
                              {session.recentAttendances.slice(0, 3).map((attendance) => (
                                <div key={attendance.id} className="flex items-center justify-between text-sm">
                                  <span>{attendance.studentName}</span>
                                  <div className="flex items-center space-x-2">
                                    <span className="text-gray-600">{mounted ? formatTime(attendance.checkedAt) : 'Loading...'}</span>
                                    <Badge variant={attendance.syncStatus === 'synced' ? 'default' : 'secondary'} className="text-xs">
                                      {attendance.syncStatus}
                                    </Badge>
                                  </div>
                                </div>
                              ))}
                            </div>
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          </div>

          {/* Create Session & Real-time Updates */}
          <div className="space-y-6">
            {/* Quick Actions */}
            <Card>
              <CardHeader>
                <CardTitle>Tạo phiên mới</CardTitle>
                <p className="text-sm text-gray-600">Loaded from Google Sheets</p>
              </CardHeader>
              <CardContent className="space-y-3">
                {khoaOptions.map(khoa => (
                  <div key={khoa} className="space-y-2">
                    <Button
                      onClick={() => createSession(khoa)}
                      disabled={loading}
                      className="w-full"
                      variant="outline"
                    >
                      <Play className="w-4 h-4 mr-2" />
                      Tạo phiên Khóa {khoa}
                    </Button>
                    <Button
                      onClick={() => checkSheetInfo(khoa)}
                      disabled={loading}
                      className="w-full"
                      variant="ghost"
                      size="sm"
                    >
                      Kiểm tra sheet {khoa}
                    </Button>
                  </div>
                ))}
              </CardContent>
            </Card>

            {/* Real-time Updates */}
            <Card>
              <CardHeader>
                <CardTitle>Cập nhật real-time</CardTitle>
              </CardHeader>
              <CardContent>
                {!mounted || realTimeUpdates.length === 0 ? (
                  <div className="text-center py-4 text-gray-500">
                    <Clock className="w-8 h-8 mx-auto mb-2 opacity-50" />
                    <p className="text-sm">{mounted ? 'Chưa có cập nhật nào' : 'Đang tải...'}</p>
                  </div>
                ) : (
                  <div className="space-y-2 max-h-64 overflow-y-auto">
                    {realTimeUpdates.map((update, index) => (
                      <div key={`${update.studentId}-${update.timestamp}`} className="text-sm p-2 bg-green-50 rounded border border-green-200">
                        <div className="flex items-center justify-between">
                          <span className="font-medium text-green-900">{update.studentName}</span>
                          <span className="text-xs text-green-700">{mounted ? formatTime(update.timestamp) : 'Loading...'}</span>
                        </div>
                        <div className="text-xs text-green-600">
                          Khóa {update.khoa} • Điểm danh thành công
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          </div>
        </div>
      </div>
    </div>
  )
}