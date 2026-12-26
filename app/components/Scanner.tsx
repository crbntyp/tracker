import { useEffect, useRef } from 'react'
import { getDetector, readBarcode } from '../lib/detector.ts'

type Props = { onCode: (code: string) => void; onProblem: (message: string) => void }

const problemFor = (error: unknown) => {
  const name = (error as Error)?.name
  if (name === 'NotAllowedError' || name === 'SecurityError') return "Camera access is blocked. Allow it in your browser's site settings, or type the number under the barcode."
  if (name === 'NotFoundError' || name === 'OverconstrainedError') return 'No camera found. Type the number under the barcode instead.'
  return "The camera didn't start. Try again, or type the number under the barcode."
}

/** Mounted only while scanning, so leaving always switches the camera off. */
export default function Scanner({ onCode, onProblem }: Props) {
  const video = useRef<HTMLVideoElement>(null)
  const handlers = useRef({ onCode, onProblem })
  handlers.current = { onCode, onProblem }

  useEffect(() => {
    let stopped = false
    let stream: MediaStream | undefined
    let timer = 0

    const run = async () => {
      if (!navigator.mediaDevices?.getUserMedia) throw new DOMException('', 'NotFoundError')
      stream = await navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: { ideal: 'environment' }, width: { ideal: 1280 } } })
      if (stopped) return stream.getTracks().forEach((track) => track.stop())
      const detector = await getDetector()
      if (stopped || !video.current) return
      video.current.srcObject = stream
      await video.current.play()

      // The same code twice in a row, so one misread frame can't win.
      let last: string | null = null
      const tick = async () => {
        if (stopped || !video.current) return
        const code = readBarcode(await detector.detect(video.current).catch(() => []))
        if (stopped) return
        if (code && code === last) {
          navigator.vibrate?.(40)
          return handlers.current.onCode(code)
        }
        last = code ?? last
        timer = window.setTimeout(tick, 120)
      }
      void tick()
    }
    run().catch((error) => !stopped && handlers.current.onProblem(problemFor(error)))

    return () => {
      stopped = true
      clearTimeout(timer)
      stream?.getTracks().forEach((track) => track.stop())
    }
  }, [])

  return <video ref={video} className="scanner" playsInline muted aria-label="Camera, point it at a barcode" />
}
