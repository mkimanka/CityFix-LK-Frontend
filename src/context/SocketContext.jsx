import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react'
import { io } from 'socket.io-client'
import { API_ORIGIN } from '../api/client.js'
import { useAuth } from './AuthContext.jsx'

const SocketContext = createContext({ socket: null, connected: false })

export function SocketProvider({ children }) {
  const { token } = useAuth()
  const [socket, setSocket] = useState(null)
  const [connected, setConnected] = useState(false)
  const [toasts, setToasts] = useState([])

  const pushToast = useCallback((tone, title, subtitle) => {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`
    setToasts((prev) => [{ id, tone, title, subtitle }, ...prev].slice(0, 3))
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id))
    }, 5000)
  }, [])

  const dismissToast = useCallback((id) => {
    setToasts((prev) => prev.filter((t) => t.id !== id))
  }, [])

  useEffect(() => {
    if (!token) {
      setSocket(null)
      setConnected(false)
      return
    }

    const s = io(API_ORIGIN, {
      auth: { token },
      transports: ['websocket', 'polling'],
      reconnection: true,
      reconnectionDelay: 2000,
    })

    setSocket(s)

    const onConnect = () => setConnected(true)
    const onDisconnect = () => setConnected(false)

    // WS-1: Live user notification
    const onNotification = (payload) => {
      if (!payload) return
      pushToast('teal', payload.title || 'New notification', payload.body || '')
    }

    // WS-2: New ticket reported in department
    const onTicketNew = (ticket) => {
      if (!ticket) return
      pushToast(
        'blue',
        `New ticket ${ticket.code || ''}`.trim(),
        ticket.title || 'A new civic issue was submitted to your department.'
      )
    }

    // WS-3: Ticket status updated
    const onTicketUpdated = (ticket) => {
      if (!ticket) return
      pushToast(
        'teal',
        `Ticket updated ${ticket.code || ''}`.trim(),
        ticket.status ? `Status changed to ${ticket.status}` : ticket.title || ''
      )
    }

    // WS-4: Ticket assigned to field engineer
    const onTicketAssigned = (ticket) => {
      if (!ticket) return
      pushToast(
        'blue',
        `Assigned ${ticket.code || 'new task'}`.trim(),
        ticket.title || 'You have been assigned a new field task.'
      )
    }

    // WS-5: Ticket SLA escalated (Level 1 -> dept office, Level 2 -> super admin)
    const onTicketEscalated = (payload) => {
      if (!payload) return
      pushToast(
        'red',
        `SLA Escalation (Level ${payload.level || 1})`,
        `${payload.code || `Ticket #${payload.id}`} exceeded its SLA deadline.`
      )
    }

    s.on('connect', onConnect)
    s.on('disconnect', onDisconnect)
    s.on('notification', onNotification)
    s.on('ticket:new', onTicketNew)
    s.on('ticket:updated', onTicketUpdated)
    s.on('ticket:assigned', onTicketAssigned)
    s.on('ticket:escalated', onTicketEscalated)

    return () => {
      s.off('connect', onConnect)
      s.off('disconnect', onDisconnect)
      s.off('notification', onNotification)
      s.off('ticket:new', onTicketNew)
      s.off('ticket:updated', onTicketUpdated)
      s.off('ticket:assigned', onTicketAssigned)
      s.off('ticket:escalated', onTicketEscalated)
      s.disconnect()
      setConnected(false)
      setSocket(null)
    }
  }, [token, pushToast])

  return (
    <SocketContext.Provider value={{ socket, connected }}>
      {children}

      {toasts.length > 0 && (
        <div className="fixed bottom-4 right-4 z-[60] flex flex-col gap-2 max-w-sm w-[calc(100vw-2rem)] pointer-events-none">
          {toasts.map((t) => (
            <div
              key={t.id}
              className="pointer-events-auto bg-slate-900 text-white border border-slate-700/80 rounded-2xl px-4 py-3 shadow-xl flex items-start gap-3 animate-in fade-in slide-in-from-bottom-2"
            >
              <span
                className={`mt-1 w-2.5 h-2.5 rounded-full shrink-0 ${
                  t.tone === 'red'
                    ? 'bg-red-400'
                    : t.tone === 'blue'
                      ? 'bg-sky-400'
                      : 'bg-emerald-400'
                }`}
              />
              <div className="min-w-0 flex-1">
                <div className="text-xs font-bold leading-snug truncate">{t.title}</div>
                {t.subtitle && (
                  <div className="text-[11px] text-slate-300 mt-0.5 line-clamp-2">
                    {t.subtitle}
                  </div>
                )}
              </div>
              <button
                type="button"
                onClick={() => dismissToast(t.id)}
                aria-label="Dismiss alert"
                className="text-slate-400 hover:text-white text-xs font-bold px-1 cursor-pointer"
              >
                ✕
              </button>
            </div>
          ))}
        </div>
      )}
    </SocketContext.Provider>
  )
}

export function useSocket() {
  return useContext(SocketContext)
}

/**
 * Subscribe to a Socket.IO event without stale closures.
 */
export function useSocketEvent(eventName, handler) {
  const { socket } = useSocket()
  const handlerRef = useRef(handler)

  useEffect(() => {
    handlerRef.current = handler
  }, [handler])

  useEffect(() => {
    if (!socket || !eventName) return
    const listener = (...args) => handlerRef.current?.(...args)
    socket.on(eventName, listener)
    return () => {
      socket.off(eventName, listener)
    }
  }, [socket, eventName])
}
