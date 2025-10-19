import { Server } from 'socket.io';

interface AttendanceUpdateData {
  studentId: string;
  studentName: string;
  khoa: string;
  sessionId: string;
  checkedAt: string;
}

export const setupSocket = (io: Server) => {
  console.log('🔧 Setting up Socket.IO server...')
  console.log('📡 Socket.IO server configuration:', {
    path: io.path(),
    transports: io.engine.opts.transports,
    cors: io.engine.opts.cors
  })
  
  io.on('connection', (socket) => {
    console.log('🔌 Client connected:', socket.id)
    console.log('📊 Total clients connected:', io.engine.clientsCount)
    console.log('🌐 Client transport:', socket.conn.transport.name)
    
    // Join room for specific khoa (course)
    socket.on('join-khoa', (khoa: string) => {
      socket.join(`khoa-${khoa}`)
      console.log(`👥 Client ${socket.id} joined khoa ${khoa}`)
    })

    // Handle attendance updates
    socket.on('attendance-update', (data: AttendanceUpdateData) => {
      console.log('📝 Attendance update received:', data)
      // Broadcast to all clients in the same khoa
      io.to(`khoa-${data.khoa}`).emit('attendance-update', {
        ...data,
        timestamp: new Date().toISOString(),
      })
    })

    // Handle session status updates
    socket.on('session-status', (data: { khoa: string; isActive: boolean; sessionId: string }) => {
      console.log('🔄 Session status update:', data)
      io.to(`khoa-${data.khoa}`).emit('session-status', data)
    })

    // Handle ping for testing
    socket.on('ping', (data) => {
      console.log('🏓 Ping received from client:', data)
      socket.emit('pong', { 
        timestamp: new Date().toISOString(),
        received: data 
      })
    })

    // Handle disconnect
    socket.on('disconnect', (reason) => {
      console.log('❌ Client disconnected:', socket.id, 'Reason:', reason)
      console.log('📊 Total clients connected after disconnect:', io.engine.clientsCount)
    })

    // Send welcome message
    socket.emit('connected', {
      message: 'Connected to AZ Attendance System',
      timestamp: new Date().toISOString(),
      socketId: socket.id,
    })
  })
  
  console.log('✅ Socket.IO server setup complete')
}

// Helper function to emit attendance updates
export const emitAttendanceUpdate = (io: Server, data: AttendanceUpdateData) => {
  io.to(`khoa-${data.khoa}`).emit('attendance-update', {
    ...data,
    timestamp: new Date().toISOString(),
  });
};