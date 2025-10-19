'use client'

import { useState, useEffect } from 'react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Loader2, Wifi, WifiOff, RefreshCw } from 'lucide-react'
import { io, Socket } from 'socket.io-client'

export default function TestSocketPage() {
  const [connected, setConnected] = useState<boolean>(false)
  const [socket, setSocket] = useState<Socket | null>(null)
  const [logs, setLogs] = useState<string[]>([])
  const [mounted, setMounted] = useState<boolean>(false)

  useEffect(() => {
    setMounted(true)
    return () => {
      if (socket) {
        socket.disconnect()
      }
    }
  }, [])

  useEffect(() => {
    if (mounted) {
      connectSocket()
    }
  }, [mounted])

  const addLog = (message: string) => {
    const timestamp = new Date().toLocaleTimeString()
    setLogs(prev => [`[${timestamp}] ${message}`, ...prev.slice(0, 19)])
  }

  const connectSocket = () => {
    if (socket) {
      socket.disconnect()
      addLog('🔌 Disconnected existing socket')
    }

    addLog('🔄 Attempting to connect Socket.IO...')
    addLog(`🌐 URL: ${window.location.origin}/api/socketio`)
    addLog(`🌐 Full URL: ${window.location.origin}`)

    try {
      // Try different connection configurations
      const configs = [
        {
          name: 'Default config',
          config: {
            path: '/api/socketio',
            transports: ['websocket', 'polling'] as const,
            forceNew: true,
            timeout: 20000,
            reconnection: true,
            reconnectionAttempts: 5,
            reconnectionDelay: 1000,
          }
        },
        {
          name: 'Websocket only',
          config: {
            path: '/api/socketio',
            transports: ['websocket'] as const,
            forceNew: true,
            timeout: 20000,
            reconnection: false,
          }
        },
        {
          name: 'Polling only',
          config: {
            path: '/api/socketio',
            transports: ['polling'] as const,
            forceNew: true,
            timeout: 20000,
            reconnection: false,
          }
        }
      ]

      // Use the first config for now
      const selectedConfig = configs[0]
      addLog(`🔧 Using config: ${selectedConfig.name}`)
      
      const newSocket = io(window.location.origin, selectedConfig.config)

      // Log connection attempts
      newSocket.io.on('open', () => {
        addLog('🔗 Transport opened')
      })

      newSocket.io.on('close', (reason) => {
        addLog(`🔗 Transport closed: ${reason}`)
      })

      newSocket.io.on('error', (error) => {
        addLog(`❌ Transport error: ${error.message}`)
      })

      newSocket.on('connect', () => {
        setConnected(true)
        addLog(`✅ Connected successfully: ${newSocket.id}`)
        addLog(`📊 Transport: ${newSocket.conn.transport.name}`)
        addLog(`🌐 Engine.io id: ${newSocket.id}`)
      })

      newSocket.on('connected', (data) => {
        addLog(`🎉 Server welcome: ${JSON.stringify(data)}`)
      })

      newSocket.on('disconnect', (reason) => {
        setConnected(false)
        addLog(`❌ Disconnected: ${reason}`)
      })

      newSocket.on('connect_error', (error) => {
        setConnected(false)
        addLog(`❌ Connection error: ${error.message}`)
        addLog(`❌ Error type: ${error.type}`)
        addLog(`❌ Error description: ${error.description}`)
        addLog(`❌ Error context: ${error.context}`)
        addLog(`❌ Error details: ${JSON.stringify(error)}`)
      })

      newSocket.on('pong', (data) => {
        addLog(`🏓 Pong received: ${JSON.stringify(data)}`)
      })

      newSocket.on('reconnect', (attemptNumber) => {
        addLog(`🔄 Reconnected after ${attemptNumber} attempts`)
      })

      newSocket.on('reconnect_attempt', (attemptNumber) => {
        addLog(`🔄 Reconnection attempt ${attemptNumber}`)
      })

      newSocket.on('reconnect_failed', () => {
        addLog('❌ Reconnection failed')
      })

      setSocket(newSocket)
      addLog('🔧 Socket.IO client created')
      
      // Add a timeout to check connection status
      setTimeout(() => {
        if (!connected) {
          addLog('⏰ Connection timeout - still not connected after 10 seconds')
        }
      }, 10000)
      
    } catch (error) {
      addLog(`❌ Failed to create socket: ${error}`)
    }
  }

  const testPing = () => {
    if (socket && connected) {
      const data = { timestamp: new Date().toISOString(), test: 'ping' }
      addLog(`🏓 Sending ping: ${JSON.stringify(data)}`)
      socket.emit('ping', data)
    } else {
      addLog('❌ Cannot send ping - not connected')
    }
  }

  const disconnectSocket = () => {
    if (socket) {
      socket.disconnect()
      setSocket(null)
      setConnected(false)
      addLog('🔌 Manually disconnected')
    }
  }

  const clearLogs = () => {
    setLogs([])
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
          <h1 className="text-3xl font-bold text-gray-900">Socket.IO Connection Test</h1>
          <p className="text-gray-600 mt-2">Test Socket.IO connection without authentication</p>
        </div>

        {/* Connection Status */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-8">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center space-x-2">
                {connected ? (
                  <Wifi className="w-5 h-5 text-green-600" />
                ) : (
                  <WifiOff className="w-5 h-5 text-red-600" />
                )}
                <span>Connection Status</span>
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-2">
                <Badge variant={connected ? "default" : "destructive"}>
                  {connected ? 'Connected' : 'Disconnected'}
                </Badge>
                {socket && (
                  <p className="text-sm text-gray-600">
                    Socket ID: {socket.id || 'Unknown'}
                  </p>
                )}
                <p className="text-sm text-gray-600">
                  Transport: {socket?.transport?.name || 'Unknown'}
                </p>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Controls</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2">
              <Button 
                onClick={connectSocket} 
                disabled={connected}
                className="w-full"
              >
                <RefreshCw className="w-4 h-4 mr-2" />
                Connect
              </Button>
              <Button 
                onClick={testPing} 
                disabled={!connected}
                variant="outline"
                className="w-full"
              >
                Test Ping
              </Button>
              <Button 
                onClick={disconnectSocket} 
                disabled={!connected}
                variant="outline"
                className="w-full"
              >
                Disconnect
              </Button>
              <Button 
                onClick={clearLogs} 
                variant="outline"
                className="w-full"
              >
                Clear Logs
              </Button>
            </CardContent>
          </Card>
        </div>

        {/* Logs */}
        <Card>
          <CardHeader>
            <CardTitle>Connection Logs</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="bg-gray-900 text-green-400 p-4 rounded-lg font-mono text-sm max-h-96 overflow-y-auto">
              {logs.length === 0 ? (
                <p className="text-gray-500">No logs yet...</p>
              ) : (
                logs.map((log, index) => (
                  <div key={index} className="mb-1">
                    {log}
                  </div>
                ))
              )}
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  )
}