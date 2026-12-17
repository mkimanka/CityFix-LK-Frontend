import { useEffect, useState } from 'react'
import { addTicketComment } from '../api/tickets.js'
import { useAuth } from '../context/AuthContext.jsx'

function formatCommentTime(iso) {
  if (!iso) return 'Just now'
  return new Date(iso).toLocaleString('en-LK', {
    day: 'numeric',
    month: 'short',
    hour: 'numeric',
    minute: '2-digit',
  })
}

export default function TicketComments({
  ticketId,
  initialComments = [],
  onCommentAdded,
  compact = false,
}) {
  const { user } = useAuth()
  const [comments, setComments] = useState(initialComments)
  const [body, setBody] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    setComments(Array.isArray(initialComments) ? initialComments : [])
  }, [ticketId, initialComments])

  const handleSubmit = async (e) => {
    e.preventDefault()
    const trimmed = body.trim()
    if (!trimmed || !ticketId || submitting) return
    setError('')
    setSubmitting(true)
    try {
      const created = await addTicketComment(ticketId, trimmed)
      const nextItem = {
        id: created.id,
        body: created.body,
        created_at: created.created_at,
        author: created.author || user?.name || 'You',
      }
      setComments((prev) => [...prev, nextItem])
      setBody('')
      onCommentAdded?.(nextItem)
    } catch (err) {
      setError(err.message || 'Could not post comment.')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className={compact ? 'space-y-3' : 'space-y-4'}>
      <div className="flex items-center justify-between">
        <h3 className={compact ? 'text-[11px] font-bold uppercase tracking-wider text-slate-400' : 'text-sm sm:text-base font-bold text-slate-900'}>
          Comments ({comments.length})
        </h3>
      </div>

      {comments.length === 0 ? (
        <p className="text-xs text-slate-400">No comments yet. Add an update or note below.</p>
      ) : (
        <div className={`space-y-2.5 ${compact ? 'max-h-36 overflow-y-auto pr-1' : 'max-h-60 overflow-y-auto pr-1'}`}>
          {comments.map((c) => (
            <div
              key={c.id}
              className="rounded-xl bg-slate-50 border border-slate-100 px-3 py-2 text-xs"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="font-semibold text-slate-900">{c.author || 'User'}</span>
                <span className="text-[11px] text-slate-400">{formatCommentTime(c.created_at)}</span>
              </div>
              <p className="text-slate-600 mt-1 leading-relaxed whitespace-pre-wrap">{c.body}</p>
            </div>
          ))}
        </div>
      )}

      {error && (
        <div className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs font-medium text-red-700">
          {error}
        </div>
      )}

      <form onSubmit={handleSubmit} className="flex items-center gap-2">
        <input
          type="text"
          value={body}
          onChange={(e) => setBody(e.target.value)}
          placeholder="Write a comment..."
          className="flex-1 min-w-0 h-10 rounded-xl border border-slate-200 bg-white px-3 text-xs sm:text-sm text-slate-800 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#0f766e]/25 focus:border-[#0f766e]"
        />
        <button
          type="submit"
          disabled={submitting || !body.trim()}
          className="h-10 px-4 rounded-xl bg-[#0f766e] hover:bg-[#115e59] disabled:opacity-50 disabled:cursor-not-allowed text-white font-semibold text-xs sm:text-sm transition-colors shrink-0 cursor-pointer"
        >
          {submitting ? 'Posting...' : 'Post'}
        </button>
      </form>
    </div>
  )
}
