/** Converte gravação ou arquivo (webm, m4a, ogg, mp3…) em WAV mono 16 kHz, formato que a IA aceita. */
export const MAX_SEGUNDOS = 120

export async function toWav(blob: Blob): Promise<Blob> {
  const ctx = new AudioContext()
  let source: AudioBuffer
  try { source = await ctx.decodeAudioData(await blob.arrayBuffer()) } finally { void ctx.close() }
  const rate = 16000
  const offline = new OfflineAudioContext(1, Math.max(1, Math.ceil(Math.min(source.duration, MAX_SEGUNDOS) * rate)), rate)
  const node = offline.createBufferSource()
  node.buffer = source
  node.connect(offline.destination)
  node.start()
  const samples = (await offline.startRendering()).getChannelData(0)
  const view = new DataView(new ArrayBuffer(44 + samples.length * 2))
  const tag = (at: number, text: string) => [...text].forEach((c, i) => view.setUint8(at + i, c.charCodeAt(0)))
  tag(0, 'RIFF'); view.setUint32(4, 36 + samples.length * 2, true); tag(8, 'WAVEfmt ')
  view.setUint32(16, 16, true); view.setUint16(20, 1, true); view.setUint16(22, 1, true)
  view.setUint32(24, rate, true); view.setUint32(28, rate * 2, true); view.setUint16(32, 2, true); view.setUint16(34, 16, true)
  tag(36, 'data'); view.setUint32(40, samples.length * 2, true)
  samples.forEach((s, i) => view.setInt16(44 + i * 2, Math.max(-1, Math.min(1, s)) * 0x7fff, true))
  return new Blob([view.buffer], { type: 'audio/wav' })
}

export const base64 = (blob: Blob) => new Promise<string>((resolve, reject) => {
  const r = new FileReader()
  r.onload = () => resolve(String(r.result).split(',')[1])
  r.onerror = () => reject(r.error)
  r.readAsDataURL(blob)
})
