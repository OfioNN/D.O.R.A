import wasmLoaderPath from '@mediapipe/tasks-vision/vision_wasm_internal.js?url'
import wasmBinaryPath from '@mediapipe/tasks-vision/vision_wasm_internal.wasm?url'
import { FACE_FRAME_MS } from '../config/interaction.ts'

/** Kamera z detekcją twarzy. Obraz jest analizowany tylko w przeglądarce, nigdzie nie zapisywany. */
export interface FaceInput {
  /**
   * Włącza kamerę (deviceId '' = domyślna); co klatkę podaje szerokość największej twarzy (część
   * kadru, 0 = brak) i czas klatki w ms. Odrzuca, gdy brak kamery lub zgody.
   */
  start(
    onFrame: (width: number, time: number) => void,
    deviceId: string,
  ): Promise<void>
  stop(): void
}

// Model z public/ i wasm z node_modules (Vite pakuje go do dist) – bez CDN, działa offline.
const MODEL_URL = `${import.meta.env.BASE_URL}models/blaze_face_short_range.tflite`

const stopTracks = (stream: MediaStream) => {
  for (const track of stream.getTracks()) track.stop()
}

export class BrowserFaceInput implements FaceInput {
  #release?: () => void
  #session = 0

  async start(
    onFrame: (width: number, time: number) => void,
    deviceId: string,
  ) {
    this.stop()
    const session = this.#session
    const stream = await navigator.mediaDevices.getUserMedia({
      video: { width: 640, height: 480, deviceId: deviceId || undefined },
    })
    const video = document.createElement('video')
    let detector
    try {
      const { FaceDetector } = await import('@mediapipe/tasks-vision')
      detector = await FaceDetector.createFromOptions(
        { wasmLoaderPath, wasmBinaryPath },
        { baseOptions: { modelAssetPath: MODEL_URL }, runningMode: 'VIDEO' },
      )
      video.muted = true
      video.srcObject = stream
      await video.play()
    } catch (e) {
      stopTracks(stream)
      throw e
    }
    if (session !== this.#session) {
      // stop() w trakcie uruchamiania
      stopTracks(stream)
      detector.close()
      return
    }
    const timer = window.setInterval(() => {
      const time = performance.now()
      const { detections } = detector.detectForVideo(video, time)
      const widest = Math.max(
        0,
        ...detections.map((d) => d.boundingBox?.width ?? 0),
      )
      onFrame(widest / video.videoWidth, time)
    }, FACE_FRAME_MS)
    this.#release = () => {
      window.clearInterval(timer)
      detector.close()
      stopTracks(stream)
    }
  }

  stop() {
    this.#session++
    this.#release?.()
    this.#release = undefined
  }
}
