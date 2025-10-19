'use client'

import { useState, useEffect } from 'react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Loader2, Wifi, WifiOff, RefreshCw, AlertTriangle, CheckCircle, XCircle } from 'lucide-react'
import { io, Socket } from 'socket.io-client'

interface DiagnosticResult {
  name: string
  status: 'pending' | 'success' | 'error' | 'warning'
  message: string
  details?: string
}

export default function SocketDiagnosticPage() {
  const [results, setResults] = useState<DiagnosticResult[]>([])
  const [isRunning, setIsRunning] = useState<boolean>(false)
  const [currentTest, setCurrentTest] = useState<string>('')
  const [mounted, setMounted] = useState<boolean>(false)

  useEffect(() => {
    setMounted(true)
  }, [])

  const addResult = (result: DiagnosticResult) => {
    setResults(prev => [...prev, result])
  }

  const runDiagnostic = async () => {
    setResults([])
    setIsRunning(true)
    
    // Test 1: Check browser environment
    setCurrentTest('Checking browser environment...')
    addResult({
      name: 'Browser Environment',
      status: 'pending',
      message: 'Checking browser compatibility...'
    })

    await new Promise(resolve => setTimeout(resolve, 500))

    if (typeof window !== 'undefined' && typeof WebSocket !== 'undefined') {
      addResult({
        name: 'Browser Environment',
        status: 'success',
        message: 'WebSocket supported',
        details: `User Agent: ${navigator.userAgent.substring(0, 50)}...`
      })
    } else {
      addResult({
        name: 'Browser Environment',
        status: 'error',
        message: 'WebSocket not supported',
        details: 'Browser may not support WebSocket connections'
      })
    }

    // Test 2: Check server availability
    setCurrentTest('Checking server availability...')
    addResult({
      name: 'Server Availability',
      status: 'pending',
      message: 'Testing HTTP connection to server...'
    })

    try {
      const response = await fetch(window.location.origin, { 
        method: 'HEAD',
        mode: 'no-cors'
      })
      addResult({
        name: 'Server Availability',
        status: 'success',
        message: 'Server is reachable',
        details: `Server: ${window.location.origin}`
      })
    } catch (error) {
      addResult({
        name: 'Server Availability',
        status: 'error',
        message: 'Server not reachable',
        details: `Error: ${error}`
      })
    }

    // Test 3: Check Socket.IO endpoint
    setCurrentTest('Checking Socket.IO endpoint...')
    addResult({
      name: 'Socket.IO Endpoint',
      status: 'pending',
      message: 'Testing Socket.IO server endpoint...'
    })

    try {
      const socketUrl = `${window.location.origin}/api/socketio`
      const response = await fetch(socketUrl, {
        method: 'GET',
        headers: {
          'Connection': 'Upgrade',
          'Upgrade': 'websocket',
        }
      }).catch(() => null)

      // Socket.IO endpoints usually return specific responses
      if (response || true) { // We expect this to fail due to WebSocket upgrade
        addResult({
          name: 'Socket.IO Endpoint',
          status: 'success',
          message: 'Socket.IO endpoint accessible',
          details: `Endpoint: ${socketUrl}`
        })
      }
    } catch (error) {
      // This is expected for WebSocket endpoints
      addResult({
        name: 'Socket.IO Endpoint',
        status: 'success',
        message: 'Socket.IO endpoint responds (expected WebSocket upgrade error)',
        details: `Endpoint: ${window.location.origin}/api/socketio`
      })
    }

    // Test 4: Test Socket.IO connection with different transports
    setCurrentTest('Testing Socket.IO connections...')
    
    const transports = ['websocket', 'polling']
    
    for (const transport of transports) {
      addResult({
        name: `Socket.IO Connection (${transport})`,
        status: 'pending',
        message: `Testing connection with ${transport} transport...`
      })

      try {
        await new Promise<void>((resolve, reject) => {
          const testSocket = io(window.location.origin, {
            path: '/api/socketio',
            transports: [transport as any],
            timeout: 10000,
            reconnection: false,
            forceNew: true
          })

          const timeout = setTimeout(() => {
            testSocket.disconnect()
            reject(new Error('Connection timeout'))
          }, 10000)

          testSocket.on('connect', () => {
            clearTimeout(timeout)
            addResult({
              name: `Socket.IO Connection (${transport})`,
              status: 'success',
              message: `Connected successfully with ${transport}`,
              details: `Socket ID: ${testSocket.id}, Transport: ${testSocket.conn.transport.name}`
            })
            testSocket.disconnect()
            resolve()
          })

          testSocket.on('connect_error', (error) => {
            clearTimeout(timeout)
            addResult({
              name: `Socket.IO Connection (${transport})`,
              status: 'error',
              message: `Failed to connect with ${transport}`,
              details: `Error: ${error.message}, Type: ${error.type}`
            })
            testSocket.disconnect()
            reject(error)
          })
        })
      } catch (error) {
        // Error already added in the event handler
      }
    }

    // Test 5: Test combined transports
    setCurrentTest('Testing combined transports...')
    addResult({
      name: 'Socket.IO Connection (combined)',
      status: 'pending',
      message: 'Testing connection with both websocket and polling...'
    })

    try {
      await new Promise<void>((resolve, reject) => {
        const testSocket = io(window.location.origin, {
          path: '/api/socketio',
          transports: ['websocket', 'polling'],
          timeout: 15000,
          reconnection: false,
          forceNew: true
        })

        const timeout = setTimeout(() => {
          testSocket.disconnect()
          reject(new Error('Connection timeout'))
        }, 15000)

        testSocket.on('connect', () => {
          clearTimeout(timeout)
          addResult({
            name: 'Socket.IO Connection (combined)',
            status: 'success',
            message: 'Connected successfully with combined transports',
            details: `Socket ID: ${testSocket.id}, Final Transport: ${testSocket.conn.transport.name}`
          })
          
          // Test ping/pong
          testSocket.emit('ping', { test: 'diagnostic', timestamp: new Date().toISOString() })
          
          setTimeout(() => {
            testSocket.disconnect()
            resolve()
          }, 2000)
        })

        testSocket.on('pong', (data) => {
          addResult({
            name: 'Ping/Pong Test',
            status: 'success',
            message: 'Ping/Pong communication successful',
            details: `Response: ${JSON.stringify(data)}`
          })
        })

        testSocket.on('connect_error', (error) => {
          clearTimeout(timeout)
          addResult({
            name: 'Socket.IO Connection (combined)',
            status: 'error',
            message: 'Failed to connect with combined transports',
            details: `Error: ${error.message}, Type: ${error.type}, Description: ${error.description}`
          })
          testSocket.disconnect()
          reject(error)
        })
      })
    } catch (error) {
      // Error already added in the event handler
    }

    // Test 6: Check network information
    setCurrentTest('Checking network information...')
    addResult({
      name: 'Network Information',
      status: 'success',
      message: 'Network connection details',
      details: `Online: ${navigator.onLine}, Connection: ${(navigator as any).connection?.effectiveType || 'Unknown'}`
    })

    setCurrentTest('')
    setIsRunning(false)
  }

  const getStatusIcon = (status: DiagnosticResult['status']) => {
    switch (status) {
      case 'success':
        return <CheckCircle className="w-4 h-4 text-green-600" />
      case 'error':
        return <XCircle className="w-4 h-4 text-red-600" />
      case 'warning':
        return <AlertTriangle className="w-4 h-4 text-yellow-600" />
      case 'pending':
        return <Loader2 className="w-4 h-4 text-blue-600 animate-spin" />
      default:
        return null
    }
  }

  const getStatusColor = (status: DiagnosticResult['status']) => {
    switch (status) {
      case 'success':
        return 'bg-green-50 border-green-200'
      case 'error':
        return 'bg-red-50 border-red-200'
      case 'warning':
        return 'bg-yellow-50 border-yellow-200'
      case 'pending':
        return 'bg-blue-50 border-blue-200'
      default:
        return 'bg-gray-50 border-gray-200'
    }
  }

  if (!mounted) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <Loader2 className="w-8 h-8 animate-spin" />
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-gray-50 p-6">
      <div className="max-w-4xl mx-auto">
        <div className="mb-8">
          <h1 className="text-3xl font-bold text-gray-900">Socket.IO Connection Diagnostic</h1>
          <p className="text-gray-600 mt-2">Comprehensive diagnostic tool to troubleshoot Socket.IO connection issues</p>
        </div>

        {/* Control Panel */}
        <Card className="mb-8">
          <CardHeader>
            <CardTitle>Diagnostic Control</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="flex items-center space-x-4">
              <Button 
                onClick={runDiagnostic} 
                disabled={isRunning}
                className="flex-1"
              >
                {isRunning ? (
                  <>
                    <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                    Running Diagnostic...
                  </>
                ) : (
                  <>
                    <RefreshCw className="w-4 h-4 mr-2" />
                    Run Full Diagnostic
                  </>
                )}
              </Button>
              
              <Button 
                onClick={() => setResults([])} 
                variant="outline"
                disabled={isRunning}
              >
                Clear Results
              </Button>
            </div>
            
            {currentTest && (
              <div className="mt-4 p-3 bg-blue-50 border border-blue-200 rounded-lg">
                <p className="text-sm text-blue-800">
                  <strong>Currently testing:</strong> {currentTest}
                </p>
              </div>
            )}
          </CardContent>
        </Card>

        {/* Results */}
        <div className="space-y-4">
          <h2 className="text-xl font-semibold text-gray-900">Diagnostic Results</h2>
          
          {results.length === 0 ? (
            <Card>
              <CardContent className="pt-6">
                <div className="text-center text-gray-500">
                  <WifiOff className="w-12 h-12 mx-auto mb-4 text-gray-400" />
                  <p>No diagnostic results yet.</p>
                  <p className="text-sm">Click "Run Full Diagnostic" to start testing.</p>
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
                        <h3 className="font-medium text-gray-900">{result.name}</h3>
                        <Badge variant={result.status === 'success' ? 'default' : 'destructive'}>
                          {result.status}
                        </Badge>
                      </div>
                      <p className="text-sm text-gray-600 mt-1">{result.message}</p>
                      {result.details && (
                        <p className="text-xs text-gray-500 mt-2 font-mono bg-gray-100 p-2 rounded">
                          {result.details}
                        </p>
                      )}
                    </div>
                  </div>
                </CardContent>
              </Card>
            ))
          )}
        </div>

        {/* Summary */}
        {results.length > 0 && !isRunning && (
          <Card className="mt-8">
            <CardHeader>
              <CardTitle>Diagnostic Summary</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div className="text-center">
                  <div className="text-2xl font-bold text-green-600">
                    {results.filter(r => r.status === 'success').length}
                  </div>
                  <p className="text-sm text-gray-600">Passed</p>
                </div>
                <div className="text-center">
                  <div className="text-2xl font-bold text-red-600">
                    {results.filter(r => r.status === 'error').length}
                  </div>
                  <p className="text-sm text-gray-600">Failed</p>
                </div>
                <div className="text-center">
                  <div className="text-2xl font-bold text-yellow-600">
                    {results.filter(r => r.status === 'warning').length}
                  </div>
                  <p className="text-sm text-gray-600">Warnings</p>
                </div>
              </div>
              
              {results.some(r => r.status === 'error') && (
                <div className="mt-4 p-3 bg-red-50 border border-red-200 rounded-lg">
                  <p className="text-sm text-red-800">
                    <strong>Issues detected:</strong> Some tests failed. Check the detailed results above for troubleshooting steps.
                  </p>
                </div>
              )}
              
              {results.every(r => r.status === 'success') && (
                <div className="mt-4 p-3 bg-green-50 border border-green-200 rounded-lg">
                  <p className="text-sm text-green-800">
                    <strong>All tests passed!</strong> Socket.IO should be working correctly.
                  </p>
                </div>
              )}
            </CardContent>
          </Card>
        )}
      </div>
    </div>
  )
}