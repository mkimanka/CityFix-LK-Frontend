import { useEffect, useRef, useState } from 'react'

/** Reusable WebRTC live camera modal for capturing photos on desktop and mobile. */
export default function CameraCaptureModal({
  open,
  title = 'Take photo',
  onCapture,
  onClose,
  onFallbackFile,
}) {
  const videoRef = useRef(null)
  const streamRef = useRef(null)
  const [cameraError, setCameraError] = useState(null)
  const [facingMode, setFacingMode] = useState('environment')

  const stopStream = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop())
      streamRef.current = null
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null
    }
  }

  useEffect(() => {
    if (!open) {
      stopStream()
      setCameraError(null)
      return undefined
    }

    let cancelled = false

    const start = async () => {
      stopStream()
      setCameraError(null)

      if (!navigator.mediaDevices?.getUserMedia) {
        setCameraError('Camera access is not supported in this browser. You can upload a photo instead.')
        return
      }

      try {
        let stream
        try {
          stream = await navigator.mediaDevices.getUserMedia({
            video: { facingMode: { ideal: facingMode } },
            audio: false,
          })
        } catch {
          stream = await navigator.mediaDevices.getUserMedia({
            video: true,
            audio: false,
          })
        }

        if (cancelled) {
          stream.getTracks().forEach((t) => t.stop())
          return
        }

        streamRef.current = stream
        if (videoRef.current) {
          videoRef.current.srcObject = stream
          await videoRef.current.play().catch(() => {})
        }
      } catch {
        if (!cancelled) {
          setCameraError('Could not access your camera. Please allow camera permission or upload an image file.')
        }
      }
    }

    start()

    return () => {
      cancelled = true
      stopStream()
    }
  }, [open, facingMode])

  if (!open) return null

  const handleCapture = () => {
    const video = videoRef.current
    if (!video || !video.videoWidth) return
    const canvas = document.createElement('canvas')
    canvas.width = video.videoWidth
    canvas.height = video.videoHeight
    const ctx = canvas.getContext('2d')
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height)
    const dataUrl = canvas.toDataURL('image/jpeg', 0.92)
    stopStream()
    onCapture?.(dataUrl)
    onClose?.()
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/70 backdrop-blur-xs"
      onClick={onClose}
    >
      <div
        className="bg-white rounded-2xl max-w-lg w-full overflow-hidden shadow-2xl border border-slate-200"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-5 py-3.5 border-b border-slate-100 flex items-center justify-between">
          <h3 className="text-sm sm:text-base font-bold text-slate-900">{title}</h3>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close camera"
            className="w-8 h-8 rounded-lg flex items-center justify-center text-slate-400 hover:text-slate-600 hover:bg-slate-100 transition-colors"
          >
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M18 6 6 18M6 6l12 12" />
            </svg>
          </button>
        </div>

        <div className="p-4 bg-slate-950 flex items-center justify-center min-h-[260px] sm:min-h-[320px] relative">
          {cameraError ? (
            <div className="text-center px-4 py-6 max-w-xs">
              <p className="text-sm text-slate-200 font-medium">{cameraError}</p>
              {onFallbackFile && (
                <button
                  type="button"
                  onClick={() => {
                    onClose?.()
                    onFallbackFile()
                  }}
                  className="mt-4 px-4 py-2 rounded-xl bg-[#0f766e] hover:bg-[#115e59] text-white text-xs font-semibold transition-colors"
                >
                  Choose file instead
                </button>
              )}
            </div>
          ) : (
            <video
              ref={videoRef}
              autoPlay
              playsInline
              muted
              className="w-full max-h-[360px] rounded-xl object-cover"
            />
          )}
        </div>

        {!cameraError && (
          <div className="px-5 py-3.5 bg-white flex flex-wrap items-center justify-between gap-2.5">
            <button
              type="button"
              onClick={() => setFacingMode((m) => (m === 'environment' ? 'user' : 'environment'))}
              className="px-3.5 py-2 rounded-xl border border-slate-200 text-slate-700 font-semibold text-xs hover:bg-slate-50 transition-colors"
            >
              Switch camera
            </button>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 rounded-xl border border-slate-200 text-slate-700 font-semibold text-xs hover:bg-slate-50 transition-colors"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleCapture}
                className="px-5 py-2 rounded-xl bg-[#0f766e] hover:bg-[#115e59] text-white font-semibold text-xs sm:text-sm shadow-2xs transition-colors"
              >
                Capture photo
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
