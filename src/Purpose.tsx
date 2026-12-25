import { useEffect, useRef, useState } from 'react'
import { IconMicrophone, IconPlayerStop, IconSparkles, IconTrash, IconUpload } from '@tabler/icons-react'
import { AiError, analyzeWithAI } from './ai'
import { MAX_SEGUNDOS, base64, toWav } from './audio'
import { interpretLocal, type Analysis } from './interpret'

const KEY = 'obracerta-chave-ia'
const readKey = () => { try { return sessionStorage.getItem(KEY) ?? localStorage.getItem(KEY) ?? '' } catch { return '' } }
const remembered = () => { try { return !!localStorage.getItem(KEY) } catch { return false } }

export default function Purpose({ text, onText, onResult }: { text: string; onText: (t: string) => void; onResult: (r: Analysis) => void }) {
  const [apiKey, setApiKey] = useState(readKey)
  const [remember, setRemember] = useState(remembered)
  const [busy, setBusy] = useState(false)
  const [result, setResult] = useState<Analysis | null>(null)
  const [error, setError] = useState('')
  const [audio, setAudio] = useState<{ blob: Blob; url: string } | null>(null)
  const [seconds, setSeconds] = useState<number | null>(null) // null = não está gravando
  const [open, setOpen] = useState(false)
  const recorder = useRef<MediaRecorder | null>(null)
  const file = useRef<HTMLInputElement>(null)

  const saveKey = (k: string, keep: boolean) => {
    setApiKey(k); setRemember(keep)
    try {
      sessionStorage.removeItem(KEY); localStorage.removeItem(KEY)
      if (k) (keep ? localStorage : sessionStorage).setItem(KEY, k)
    } catch { /* fica só na tela */ }
  }

  useEffect(() => () => { if (audio) URL.revokeObjectURL(audio.url) }, [audio])
  useEffect(() => () => { const r = recorder.current; if (r && r.state !== 'inactive') { r.onstop = null; r.stop(); r.stream.getTracks().forEach(t => t.stop()) } }, [])
  const recording = seconds !== null
  useEffect(() => {
    if (!recording) return
    const t = setInterval(() => setSeconds(s => (s === null ? s : s + 1)), 1000)
    return () => clearInterval(t)
  }, [recording])
  useEffect(() => { if (seconds !== null && seconds >= MAX_SEGUNDOS) recorder.current?.stop() }, [seconds])

  async function useAudio(blob: Blob) {
    try {
      const wav = await toWav(blob)
      setAudio({ blob: wav, url: URL.createObjectURL(wav) }); setError('')
    } catch { setError('Não consegui abrir esse áudio. Tente gravar aqui ou anexar um arquivo mp3 ou m4a.') }
  }

  async function record() {
    if (recording) return recorder.current?.stop()
    setError('')
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true })
      const r = new MediaRecorder(stream), parts: Blob[] = []
      r.ondataavailable = e => parts.push(e.data)
      r.onstop = () => { stream.getTracks().forEach(t => t.stop()); setSeconds(null); void useAudio(new Blob(parts, { type: r.mimeType })) }
      recorder.current = r
      r.start(); setSeconds(0)
    } catch { setError('Não consegui usar o microfone. Libere a permissão no navegador ou anexe um áudio.') }
  }

  async function analyze() {
    const key = apiKey.trim()
    if (!text.trim() && !audio) return setError('Escreva ou grave a finalidade antes de analisar.')
    if (audio && !key && !text.trim()) { setOpen(true); return setError('Para a IA ouvir o áudio, ligue a IA com a chave do Gemini, ou escreva a finalidade.') }
    setError(''); setBusy(true)
    let r: Analysis | null = null
    try {
      r = key ? await analyzeWithAI(key, text, audio ? await base64(audio.blob) : undefined) : interpretLocal(text)
      if (!key && audio) setError('Sem a IA ligada, li só o texto. O áudio não foi analisado.')
    } catch (e) {
      const reason = e instanceof AiError ? e.message : 'A análise por IA falhou.'
      if (text.trim()) { r = interpretLocal(text); setError(`${reason} Usei a leitura por palavras-chave no texto.`) }
      else setError(`${reason} O áudio continua aqui para você tentar de novo.`)
    }
    if (r) { setResult(r); onResult(r) }
    setBusy(false)
  }

  const clock = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`

  return (
    <div className="mb-6 rounded-2xl bg-white p-5">
      <label className="field text-base">Explique a finalidade
        <textarea className="input !h-auto py-2 text-sm" rows={6} maxLength={3000} value={text} onChange={e => onText(e.target.value)}
          placeholder={'Conte com suas palavras. Ajuda saber:\n• o que o cliente quer ver (rosto, notas, placa, movimento)\n• onde a câmera vai ficar e a que distância\n• como é a luz à noite\n• se já há cabo, Wi-Fi ou energia no ponto\n• o que já deu errado ali'} />
      </label>

      <div className="mt-3 flex flex-wrap items-center gap-2">
        <span className="text-n-600">Ou explique por áudio:</span>
        <button type="button" className="btn" aria-pressed={recording} disabled={busy} onClick={record}>
          {recording ? <><IconPlayerStop size={20} className="text-bad" />Parar ({clock(seconds)})</> : <><IconMicrophone size={20} />Gravar áudio</>}
        </button>
        <button type="button" className="btn" disabled={busy || recording} onClick={() => file.current?.click()}><IconUpload size={20} />Anexar áudio</button>
        <input ref={file} data-testid="arquivo-audio" type="file" accept="audio/*,.opus,.ogg,.m4a" className="hidden" onChange={e => { const f = e.target.files?.[0]; e.target.value = ''; if (f) void useAudio(f) }} />
        {audio && (
          <>
            <audio controls src={audio.url} aria-label="Ouvir o áudio" className="h-11 max-w-full" />
            <button type="button" className="btn w-11 !px-0" aria-label="Remover áudio" onClick={() => setAudio(null)}><IconTrash size={20} /></button>
          </>
        )}
      </div>
      <p className="mt-2 text-n-500">Até 2 minutos. Não diga nem escreva nome do cliente, endereço ou senhas.</p>

      <div className="mt-3 flex flex-wrap items-center gap-3">
        <button type="button" className="btn" disabled={busy || recording} onClick={analyze}><IconSparkles size={20} />{busy ? 'Analisando…' : apiKey.trim() ? 'Analisar com IA' : 'Analisar finalidade'}</button>
        <span className="text-n-600">{apiKey.trim() ? 'IA ligada (Gemini).' : 'IA desligada: leitura por palavras-chave, só do texto.'}</span>
      </div>
      <details className="mt-3" open={open} onToggle={e => setOpen(e.currentTarget.open)}>
        <summary className="tap flex min-h-11 items-center text-brand-700 underline">Ligar a IA</summary>
        <label className="field max-w-md">Chave da API do Gemini (Google)
          <input className="input" type="password" autoComplete="off" spellCheck={false} value={apiKey} onChange={e => saveKey(e.target.value, remember)} placeholder="Cole a chave aqui" />
        </label>
        <label className="tap flex min-h-11 items-center gap-2"><input type="checkbox" checked={remember} onChange={e => saveKey(apiKey, e.target.checked)} />Lembrar neste aparelho</label>
        <p className="mt-2 max-w-2xl text-n-600">Sem marcar, a chave some ao fechar a aba. O texto e o áudio são enviados ao Google, que os trata conforme o plano da chave, e cada análise conta na cota dela. Não marque em computador de outra pessoa.</p>
      </details>
      <div aria-live="polite">
        {error && <p role="alert" className="mt-3 text-bad">⚠ {error}</p>}
        {result && (
          <div className="mt-3 rounded-lg bg-brand-50 p-4">
            <p className="text-xs text-brand-700">Análise por {result.origem}</p>
            {result.ouvido && <p className="mb-2 text-n-600">No áudio, entendi: “{result.ouvido}”</p>}
            <p data-testid="analise">{result.analise}</p>
            {result.cuidados.length > 0 && <ul className="mt-2 list-disc pl-5">{result.cuidados.map(c => <li key={c}>{c}</li>)}</ul>}
          </div>
        )}
      </div>
    </div>
  )
}
