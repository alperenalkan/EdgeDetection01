import { useEffect, useMemo, useState } from 'react'
import './App.css'
import i18nModule, { setLanguage, getLanguage } from './i18n'
import tr from './locales/tr.json'
import de from './locales/de.json'
const i18n = i18nModule

const getAlgorithmOptions = () => [
  { value: 'CANNY', label: i18n.t('algorithms.CANNY') },
  { value: 'LAPLACIAN', label: i18n.t('algorithms.LAPLACIAN') },
  { value: 'SOBEL', label: i18n.t('algorithms.SOBEL') },
  { value: 'SCHARR', label: i18n.t('algorithms.SCHARR') },
  { value: 'ML_HED', label: i18n.t('algorithms.ML_HED') },
]

const getPresetOptions = () => ({
  CANNY: [
    { name: i18n.t('presets.CANNY.Soft edges.name'), description: i18n.t('presets.CANNY.Soft edges.description'), low: 50, high: 150, blur: true },
    { name: i18n.t('presets.CANNY.Balanced.name'), description: i18n.t('presets.CANNY.Balanced.description'), low: 100, high: 200, blur: true },
    { name: i18n.t('presets.CANNY.Hard edges.name'), description: i18n.t('presets.CANNY.Hard edges.description'), low: 150, high: 250, blur: false },
  ],
  LAPLACIAN: [
    { name: i18n.t('presets.LAPLACIAN.Fine detail.name'), description: i18n.t('presets.LAPLACIAN.Fine detail.description'), ksize: 3, blur: true },
    { name: i18n.t('presets.LAPLACIAN.Bold edges.name'), description: i18n.t('presets.LAPLACIAN.Bold edges.description'), ksize: 5, blur: false },
  ],
  SOBEL: [
    { name: i18n.t('presets.SOBEL.Balanced.name'), description: i18n.t('presets.SOBEL.Balanced.description'), ksize: 3, blur: true },
    { name: i18n.t('presets.SOBEL.Strong gradients.name'), description: i18n.t('presets.SOBEL.Strong gradients.description'), ksize: 5, blur: false },
  ],
  SCHARR: [
    { name: i18n.t('presets.SCHARR.Standard.name'), description: i18n.t('presets.SCHARR.Standard.description'), blur: true },
    { name: i18n.t('presets.SCHARR.Raw gradients.name'), description: i18n.t('presets.SCHARR.Raw gradients.description'), blur: false },
  ],
  ML_HED: [],
})

const getOverlayModes = () => [
  { value: 'OVERLAY', label: i18n.t('overlay.OVERLAY') },
  { value: 'COLORIZED', label: i18n.t('overlay.COLORIZED') },
  { value: 'NONE', label: i18n.t('overlay.NONE') },
]

const getOverlayLabelByValue = () => {
  const modes = getOverlayModes()
  return modes.reduce((acc, item) => {
  acc[item.value] = item.label
  return acc
}, {})
}

const overlayModeToCode = {
  NONE: '0',
  OVERLAY: '1',
  COLORIZED: '2',
}

const codeToOverlayMode = {
  '0': 'NONE',
  '1': 'OVERLAY',
  '2': 'COLORIZED',
}

const defaultOverlay = {
  mode: 'OVERLAY',
  color: '#00ffff',
  opacity: 60,
  thick: false,
}

function hexToRgb(hex) {
  if (!hex) {
    return { r: 0, g: 255, b: 255 }
  }
  const normalized = hex.replace('#', '')
  const value = Number.parseInt(normalized, 16)
  return {
    r: (value >> 16) & 255,
    g: (value >> 8) & 255,
    b: value & 255,
  }
}

function resolveOverlayLabel(mode) {
  if (!mode) return null
  const overlayLabelByValue = getOverlayLabelByValue()
  if (overlayLabelByValue[mode]) return overlayLabelByValue[mode]
  const normalized = codeToOverlayMode[mode]
  if (normalized && overlayLabelByValue[normalized]) {
    return overlayLabelByValue[normalized]
  }
  return null
}

function normalizeOverlayMode(mode) {
  if (!mode) return defaultOverlay.mode
  const overlayLabelByValue = getOverlayLabelByValue()
  if (overlayLabelByValue[mode]) {
    return mode
  }
  const normalized = codeToOverlayMode[mode]
  return normalized ?? defaultOverlay.mode
}

const defaultParams = {
  low: '100',
  high: '200',
  laplaceKsize: '3',
  sobelKsize: '3',
}

const getParameterHints = () => {
  const lang = getLanguage()
  const translations = lang === 'de' ? de : tr
  return translations.parameterHints || {
    CANNY: [],
    LAPLACIAN: [],
    SOBEL: [],
    SCHARR: [],
    ML_HED: [],
  }
}

function App() {
  const [language, setLanguageState] = useState(getLanguage())
  const [file, setFile] = useState(null)
  const [files, setFiles] = useState([])
  const [previewUrl, setPreviewUrl] = useState('')
  const [resultUrl, setResultUrl] = useState('')
  const [algorithm, setAlgorithm] = useState('CANNY')
  const [low, setLow] = useState(defaultParams.low)
  const [high, setHigh] = useState(defaultParams.high)
  const [laplaceKsize, setLaplaceKsize] = useState(defaultParams.laplaceKsize)
  const [sobelKsize, setSobelKsize] = useState(defaultParams.sobelKsize)
  const [blur, setBlur] = useState(true)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [activePreset, setActivePreset] = useState(null)
  const [compareEnabled, setCompareEnabled] = useState(false)
  const [compareSplit, setCompareSplit] = useState(50)
  const [overlayMode, setOverlayMode] = useState(defaultOverlay.mode)
  const [overlayColor, setOverlayColor] = useState(defaultOverlay.color)
  const [overlayOpacity, setOverlayOpacity] = useState(defaultOverlay.opacity)
  const [overlayThick, setOverlayThick] = useState(defaultOverlay.thick)
  const [overlayEnabled, setOverlayEnabled] = useState(false)
  const [lastOverlayMode, setLastOverlayMode] = useState(defaultOverlay.mode)
  const [analysis, setAnalysis] = useState(null)
  const [customPresets, setCustomPresets] = useState(() => {
    if (typeof window === 'undefined') return []
    try {
      const stored = window.localStorage.getItem('edge-presets')
      return stored ? JSON.parse(stored) : []
    } catch {
      return []
    }
  })
  const [presetName, setPresetName] = useState('')
  const [imageStats, setImageStats] = useState(null)
  const [autoSuggestion, setAutoSuggestion] = useState(null)
  const [suggestionNote, setSuggestionNote] = useState('')
  const [batchMode, setBatchMode] = useState(false)
  const [batchDownloadUrl, setBatchDownloadUrl] = useState('')
  const [processedFileNames, setProcessedFileNames] = useState([])
  const [enableContours, setEnableContours] = useState(false)
  const [minContourArea, setMinContourArea] = useState('100')
  const [contourColor, setContourColor] = useState('#ff0000')
  const [resultBlob, setResultBlob] = useState(null)
  const [shareMessage, setShareMessage] = useState('')
  const [tutorialMode, setTutorialMode] = useState(false)
  const [accordionOpen, setAccordionOpen] = useState({
    image: true,
    algorithm: true,
    parameters: true,
  })
  // Camera states
  const [cameraActive, setCameraActive] = useState(false)
  const [cameraStream, setCameraStream] = useState(null)
  const [videoRef, setVideoRef] = useState(null)

  useEffect(() => {
    if (!file || batchMode) {
      setPreviewUrl('')
      return undefined
    }
    const url = URL.createObjectURL(file)
    setPreviewUrl(url)
    return () => URL.revokeObjectURL(url)
  }, [file, batchMode])

  useEffect(() => {
    return () => {
      if (resultUrl) {
        URL.revokeObjectURL(resultUrl)
      }
    }
  }, [resultUrl])

  useEffect(() => {
    return () => {
      if (batchDownloadUrl) {
        URL.revokeObjectURL(batchDownloadUrl)
      }
    }
  }, [batchDownloadUrl])

  useEffect(() => {
    if (batchMode) {
      setCompareEnabled(false)
    }
  }, [batchMode])

  useEffect(() => {
    if (typeof window === 'undefined') {
      return
    }
    const params = new URLSearchParams(window.location.search)
    if (!params.toString()) {
      return
    }

    const alg = params.get('alg')
    if (alg && getAlgorithmOptions().some((item) => item.value === alg)) {
      setAlgorithm(alg)
    }

    const lowParam = params.get('low')
    if (lowParam !== null) {
      setLow(lowParam)
    }
    const highParam = params.get('high')
    if (highParam !== null) {
      setHigh(highParam)
    }
    const ksizeParam = params.get('ksize')
    if (ksizeParam !== null) {
      setLaplaceKsize(ksizeParam)
      setSobelKsize(ksizeParam)
    }
    const blurParam = params.get('blur')
    if (blurParam !== null) {
      setBlur(blurParam === 'true')
    }

    const batchParam = params.get('batch')
    if (batchParam !== null) {
      setBatchMode(batchParam === 'true')
    }

    const overlayParam = params.get('overlay')
    if (overlayParam) {
      const normalized = normalizeOverlayMode(overlayParam)
      setOverlayMode(normalized)
      const enabled = normalized !== 'NONE'
      setOverlayEnabled(enabled)
      setLastOverlayMode(enabled ? normalized : lastOverlayMode)
    }
    const overlayColorParam = params.get('ovColor')
    if (overlayColorParam) {
      setOverlayColor(overlayColorParam)
    }
    const overlayOpacityParam = params.get('ovOpacity')
    if (overlayOpacityParam) {
      const value = Number(overlayOpacityParam)
      if (!Number.isNaN(value)) {
        setOverlayOpacity(value)
      }
    }
    const overlayThickParam = params.get('ovThick')
    if (overlayThickParam !== null) {
      setOverlayThick(overlayThickParam === 'true')
    }

    const contoursParam = params.get('contours')
    if (contoursParam !== null) {
      setEnableContours(contoursParam === 'true')
    }
    const contourAreaParam = params.get('contourArea')
    if (contourAreaParam !== null) {
      setMinContourArea(contourAreaParam)
    }
    const contourColorParam = params.get('contourColor')
    if (contourColorParam) {
      setContourColor(contourColorParam)
    }
    const tutorialParam = params.get('tutorial')
    if (tutorialParam !== null) {
      setTutorialMode(tutorialParam === 'true')
    }
  }, [])

  useEffect(() => {
    if (!shareMessage) {
      return undefined
    }
    const timeout = setTimeout(() => setShareMessage(''), 3200)
    return () => clearTimeout(timeout)
  }, [shareMessage])

  const handleFileChange = (event) => {
    setError('')
    setShareMessage('')
    const newFile = event.target.files?.[0]
    if (!newFile) {
      setFile(null)
      setActivePreset(null)
      setAnalysis(null)
      setImageStats(null)
      setAutoSuggestion(null)
      setSuggestionNote('')
      setFiles([])
      resetResult()
      return
    }
    resetResult()
    setFile(newFile)
    setFiles([])
    setActivePreset(null)
    setAnalysis(null)
    setImageStats(null)
    setAutoSuggestion(null)
    setSuggestionNote('')
  }

  const startCamera = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'environment' }, // Back camera on mobile/Raspberry Pi
      })
      setCameraStream(stream)
      setCameraActive(true)
      if (videoRef) {
        videoRef.srcObject = stream
      }
    } catch (err) {
      setError('Kamera erişimi başarısız: ' + (err.message || 'Bilinmeyen hata'))
      console.error('Camera error:', err)
    }
  }

  const stopCamera = () => {
    if (cameraStream) {
      cameraStream.getTracks().forEach((track) => track.stop())
      setCameraStream(null)
      setCameraActive(false)
      if (videoRef) {
        videoRef.srcObject = null
      }
    }
  }

  const capturePhoto = () => {
    if (!videoRef || !cameraActive) {
      setError('Kamera aktif değil')
      return
    }
    const canvas = document.createElement('canvas')
    canvas.width = videoRef.videoWidth
    canvas.height = videoRef.videoHeight
    const ctx = canvas.getContext('2d')
    ctx.drawImage(videoRef, 0, 0)
    canvas.toBlob((blob) => {
      if (blob) {
        const photoFile = new File([blob], `camera-${Date.now()}.jpg`, { type: 'image/jpeg' })
        setFile(photoFile)
        resetResult()
        setActivePreset(null)
        setAnalysis(null)
        setImageStats(null)
        setAutoSuggestion(null)
        setSuggestionNote('')
        stopCamera()
      } else {
        setError('Fotoğraf çekilemedi')
      }
    }, 'image/jpeg', 0.95)
  }

  // Cleanup camera on unmount
  useEffect(() => {
    return () => {
      stopCamera()
    }
  }, [])

  const handleBatchFilesChange = (event) => {
    setError('')
    setShareMessage('')
    const selected = Array.from(event.target.files ?? [])
    if (!selected.length) {
      resetResult()
      setFiles([])
      setProcessedFileNames([])
      return
    }
    resetResult()
    setFiles(selected)
    setProcessedFileNames([])
  }

  const handleBatchToggle = (newValue) => {
    resetResult()
    setShareMessage('')
    setBatchMode(newValue)
    setFile(null)
    setFiles([])
    setProcessedFileNames([])
  }

  const downloadName = useMemo(
    () => `edges-${algorithm.toLowerCase()}.png`,
    [algorithm],
  )

  const handleSubmit = async (event) => {
    event.preventDefault()
    if (batchMode) {
      if (!files.length) {
        setError(i18n.t('messages.noImagesSelected'))
        return
      }
    } else if (!file) {
      setError(i18n.t('messages.noImageSelected'))
      return
    }

    setLoading(true)
    setError('')
    setShareMessage('')

    const params = new FormData()
    let endpoint = '/api/edges/detect'
    if (batchMode) {
      files.forEach((item) => {
        params.append('files', item)
      })
    } else {
      params.append('file', file)
    }
    params.append('algorithm', algorithm)
    params.append('blur', String(blur))

    if (algorithm === 'CANNY') {
      params.append('low', low || '')
      params.append('high', high || '')
    } else if (algorithm === 'LAPLACIAN') {
      params.append('ksize', laplaceKsize || '')
    } else if (algorithm === 'SOBEL') {
      params.append('ksize', sobelKsize || '')
    }
    const effectiveOverlayMode = overlayEnabled ? overlayMode : 'NONE'
    const overlayCode = overlayModeToCode[effectiveOverlayMode] ?? '1'
    params.append('overlayMode', overlayCode)
    params.append('overlayOpacity', overlayEnabled ? String((overlayOpacity ?? 60) / 100) : '0')
    const { r, g, b } = hexToRgb(overlayEnabled ? overlayColor : defaultOverlay.color)
    params.append('overlayR', String(r))
    params.append('overlayG', String(g))
    params.append('overlayB', String(b))
    params.append('overlayThick', String(overlayEnabled ? Boolean(overlayThick) : false))
    params.append('enableContours', String(Boolean(enableContours)))
    if (enableContours) {
      params.append('minContourArea', String(minContourArea || '100'))
      const { r: cr, g: cg, b: cb } = hexToRgb(contourColor)
      params.append('contourR', String(cr))
      params.append('contourG', String(cg))
      params.append('contourB', String(cb))
    }

    if (batchMode) {
      endpoint = '/api/edges/detect/batch'
    }

    try {
      const response = await fetch(endpoint, {
        method: 'POST',
        body: params,
      })
      if (!response.ok) {
        const message = await response.text()
        throw new Error(message || `HTTP ${response.status}`)
      }
      const blob = await response.blob()
      if (batchMode) {
        if (batchDownloadUrl) {
          URL.revokeObjectURL(batchDownloadUrl)
        }
        if (resultUrl) {
          URL.revokeObjectURL(resultUrl)
        }
        const zipUrl = URL.createObjectURL(blob)
        setBatchDownloadUrl(zipUrl)
        const processed = files
          .filter((item) => item && item.size > 0)
          .map((item) => item.name)
        setProcessedFileNames(processed)
        setResultUrl('')
        setAnalysis(null)
        setResultBlob(null)
      } else {
        if (resultUrl) {
          URL.revokeObjectURL(resultUrl)
        }
        const url = URL.createObjectURL(blob)
        const analysisResult = await analyzeEdgeBlob(blob)
        setResultUrl(url)
        setAnalysis(analysisResult)
        setResultBlob(blob)
      }
    } catch (err) {
      setError(err.message || 'İşlem sırasında hata oluştu.')
    } finally {
      setLoading(false)
    }
  }

  const resetResult = () => {
    if (resultUrl) {
      URL.revokeObjectURL(resultUrl)
    }
    if (batchDownloadUrl) {
      URL.revokeObjectURL(batchDownloadUrl)
    }
    setResultUrl('')
    setError('')
    setCompareEnabled(false)
    setAnalysis(null)
    setBatchDownloadUrl('')
    setProcessedFileNames([])
    setResultBlob(null)
    setShareMessage('')
  }

  const applyPreset = (preset) => {
    resetResult()
    setShareMessage('')
    setActivePreset(preset.name)
    const targetAlgorithm = preset.algorithm ?? algorithm
    if (preset.algorithm) {
      setAlgorithm(preset.algorithm)
    }
    if (preset.low !== undefined) {
      setLow(String(preset.low))
    }
    if (preset.high !== undefined) {
      setHigh(String(preset.high))
    }
    if (preset.ksize !== undefined) {
      if (targetAlgorithm === 'LAPLACIAN') {
        setLaplaceKsize(String(preset.ksize))
      } else if (targetAlgorithm === 'SOBEL') {
        setSobelKsize(String(preset.ksize))
      }
    }
    if (preset.blur !== undefined) {
      setBlur(Boolean(preset.blur))
    }
    if (preset.overlayMode !== undefined) {
      const normalized = normalizeOverlayMode(preset.overlayMode)
      setOverlayMode(normalized)
      setOverlayEnabled(normalized !== 'NONE')
      if (normalized !== 'NONE') {
        setLastOverlayMode(normalized)
      }
    } else {
      setOverlayMode(defaultOverlay.mode)
      setOverlayEnabled(true)
      setLastOverlayMode(defaultOverlay.mode)
    }
    if (preset.overlayColor !== undefined) {
      setOverlayColor(preset.overlayColor || defaultOverlay.color)
    } else {
      setOverlayColor(defaultOverlay.color)
    }
    if (preset.overlayOpacity !== undefined) {
      setOverlayOpacity(Number(preset.overlayOpacity))
    } else {
      setOverlayOpacity(defaultOverlay.opacity)
    }
    if (preset.overlayThick !== undefined) {
      setOverlayThick(Boolean(preset.overlayThick))
    } else {
      setOverlayThick(defaultOverlay.thick)
    }
    if (preset.enableContours !== undefined) {
      setEnableContours(Boolean(preset.enableContours))
    }
    if (preset.minContourArea !== undefined) {
      setMinContourArea(String(preset.minContourArea))
    }
    if (preset.contourColor !== undefined) {
      setContourColor(preset.contourColor || '#ff0000')
    }
  }

  const presetsForAlgorithm = (getPresetOptions()[algorithm] ?? [])

  useEffect(() => {
    let cancelled = false
    const computeStats = async () => {
      const sourceFile = batchMode ? files[0] : file
      if (!sourceFile) {
        setImageStats(null)
        setAutoSuggestion(null)
        setSuggestionNote('')
        return
      }
      try {
        const bitmap =
          typeof createImageBitmap === 'function'
            ? await createImageBitmap(sourceFile)
            : await new Promise((resolve, reject) => {
                const img = new Image()
                const objectUrl = URL.createObjectURL(sourceFile)
                img.onload = () => {
                  URL.revokeObjectURL(objectUrl)
                  resolve(img)
                }
                img.onerror = (err) => {
                  URL.revokeObjectURL(objectUrl)
                  reject(err)
                }
                img.src = objectUrl
              })

        if (cancelled) {
          if (typeof bitmap.close === 'function') bitmap.close()
          return
        }

        const width = bitmap.width
        const height = bitmap.height
        const canvas = document.createElement('canvas')
        canvas.width = width
        canvas.height = height
        const ctx = canvas.getContext('2d', { willReadFrequently: true })
        ctx.drawImage(bitmap, 0, 0, width, height)

        if (typeof bitmap.close === 'function') {
          bitmap.close()
        } else if ('src' in bitmap) {
          URL.revokeObjectURL(bitmap.src)
        }

        const { data } = ctx.getImageData(0, 0, width, height)
        const histogram = new Array(256).fill(0)
        let sum = 0
        let sumSq = 0
        for (let i = 0; i < data.length; i += 4) {
          const value = Math.round((data[i] + data[i + 1] + data[i + 2]) / 3)
          histogram[value] += 1
          sum += value
          sumSq += value * value
        }
        const totalPixels = data.length / 4
        let cumulative = 0
        let median = 0
        const half = totalPixels / 2
        for (let idx = 0; idx < histogram.length; idx += 1) {
          cumulative += histogram[idx]
          if (cumulative >= half) {
            median = idx
            break
          }
        }
        const mean = totalPixels === 0 ? 0 : sum / totalPixels
        const variance =
          totalPixels === 0 ? 0 : sumSq / totalPixels - mean * mean
        if (!cancelled) {
          setImageStats({
            width,
            height,
            mean,
            median,
            std: Math.sqrt(Math.max(variance, 0)),
            totalPixels,
          })
        }
      } catch (statsError) {
        console.error('Image stats failed:', statsError)
        if (!cancelled) {
          setImageStats(null)
          setAutoSuggestion(null)
          setSuggestionNote('')
        }
      }
    }
    computeStats()
    return () => {
      cancelled = true
    }
  }, [file, files, batchMode])

  useEffect(() => {
    if (!imageStats) {
      setAutoSuggestion(null)
      setSuggestionNote('')
      return
    }
    const { median, std, width, height } = imageStats
    let suggestion = null
    let note = ''
    if (algorithm === 'CANNY') {
      const low = Math.max(0, Math.round(Math.max(0, median * 0.66 - std * 0.2)))
      const high = Math.min(
        255,
        Math.max(low + 1, Math.round(median * 1.33 + std * 0.4)),
      )
      suggestion = { low, high, blur: std > 15 }
      note = `Median ${median.toFixed(0)}, std ${std.toFixed(
        1,
      )} baz alınarak eşikler önerildi.`
    } else if (algorithm === 'LAPLACIAN') {
      const ksize = width * height > 1_000_000 ? 5 : 3
      suggestion = { ksize, blur: std > 10 }
      note = `Çözünürlük ${width}×${height}, std ${std.toFixed(
        1,
      )} ⇒ kernel ${ksize}.`
    } else if (algorithm === 'SOBEL') {
      const ksize = std > 20 ? 5 : 3
      suggestion = { ksize, blur: std > 12 }
      note = `Std ${std.toFixed(1)} temel alınarak kernel ${ksize} önerildi.`
    } else if (algorithm === 'SCHARR') {
      suggestion = { blur: std > 8 }
      note = `Std ${std.toFixed(1)} ⇒ blur ${std > 8 ? 'açık' : 'kapalı'} önerildi.`
    }
    setAutoSuggestion(suggestion)
    if (batchMode && note) {
      setSuggestionNote(`${note} (İlk dosya baz alınarak)`)
    } else {
      setSuggestionNote(note)
    }
  }, [algorithm, imageStats, batchMode])

  const persistCustomPresets = (presets) => {
    setCustomPresets(presets)
    try {
      window.localStorage.setItem('edge-presets', JSON.stringify(presets))
    } catch {
      // ignore storage errors silently
    }
  }

  const exportPresets = () => {
    if (!customPresets.length) {
      setError('Önce en az bir özel preset kaydedin.')
      return
    }
    const payload = JSON.stringify(
      {
        exportedAt: new Date().toISOString(),
        version: 1,
        presets: customPresets,
      },
      null,
      2,
    )
    const blob = new Blob([payload], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = 'edge-presets.json'
    a.click()
    URL.revokeObjectURL(url)
  }

  const saveCustomPreset = () => {
    if (!presetName.trim()) {
      setError('Preset adı boş olamaz.')
      return
    }
    const presetId =
      typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
        ? crypto.randomUUID()
        : `preset-${Date.now()}-${Math.random().toString(16).slice(2, 8)}`
    const base = {
      id: presetId,
      name: presetName.trim(),
      algorithm,
      blur,
      overlayMode,
      overlayOpacity,
      overlayColor,
      overlayThick,
      enableContours,
      minContourArea,
      contourColor,
    }
    let payload = base
    if (algorithm === 'CANNY') {
      payload = { ...base, low: Number(low), high: Number(high) }
    } else if (algorithm === 'LAPLACIAN') {
      payload = { ...base, ksize: Number(laplaceKsize) }
    } else if (algorithm === 'SOBEL') {
      payload = { ...base, ksize: Number(sobelKsize) }
    }

    persistCustomPresets([payload, ...customPresets].slice(0, 20))
    setPresetName('')
    setError('')
  }

  const deleteCustomPreset = (id) => {
    persistCustomPresets(customPresets.filter((preset) => preset.id !== id))
    if (activePreset && customPresets.some((p) => p.id === id && p.name === activePreset)) {
      setActivePreset(null)
    }
  }

  const deleteAllCustomPresets = () => {
    if (window.confirm(i18n.t('messages.confirmDeleteAllPresets'))) {
      persistCustomPresets([])
      setActivePreset(null)
    }
  }

  const applyAutoSuggestion = () => {
    if (!autoSuggestion) {
      setError('Öneri için görsel istatistiği bulunamadı.')
      return
    }
    resetResult()
    setActivePreset(null)
    if (autoSuggestion.low !== undefined) {
      setLow(String(autoSuggestion.low))
    }
    if (autoSuggestion.high !== undefined) {
      setHigh(String(autoSuggestion.high))
    }
    if (autoSuggestion.ksize !== undefined) {
      if (algorithm === 'LAPLACIAN') {
        setLaplaceKsize(String(autoSuggestion.ksize))
      } else if (algorithm === 'SOBEL') {
        setSobelKsize(String(autoSuggestion.ksize))
      }
    }
    if (autoSuggestion.blur !== undefined) {
      setBlur(Boolean(autoSuggestion.blur))
    }
    setSuggestionNote((prev) =>
      prev ? `${prev} Değerler uygulandı.` : 'Önerilen değerler uygulandı.',
    )
    setError('')
  }

  const analyzeEdgeBlob = async (blob) => {
    try {
      const bitmap =
        typeof createImageBitmap === 'function'
          ? await createImageBitmap(blob)
          : await new Promise((resolve, reject) => {
              const img = new Image()
              img.onload = () => resolve(img)
              img.onerror = reject
              img.src = URL.createObjectURL(blob)
            })

      const width = bitmap.width
      const height = bitmap.height
      const canvas = document.createElement('canvas')
      canvas.width = width
      canvas.height = height
      const ctx = canvas.getContext('2d', { willReadFrequently: true })
      ctx.drawImage(bitmap, 0, 0)

      if (typeof bitmap.close === 'function') {
        bitmap.close()
      } else if ('src' in bitmap) {
        URL.revokeObjectURL(bitmap.src)
      }

      const { data } = ctx.getImageData(0, 0, width, height)
      const bins = new Array(256).fill(0)
      let sum = 0
      let nonZero = 0
      const totalPixels = data.length / 4

      for (let i = 0; i < data.length; i += 4) {
        const value = data[i]
        bins[value] += 1
        sum += value
        if (value > 0) nonZero += 1
      }

      const maxCount = bins.reduce((acc, val) => (val > acc ? val : acc), 0)

      return {
        bins,
        normalized: bins.map((count) =>
          maxCount === 0 ? 0 : Math.round((count / maxCount) * 100),
        ),
        mean: totalPixels === 0 ? 0 : sum / totalPixels,
        nonZeroRatio: totalPixels === 0 ? 0 : nonZero / totalPixels,
        totalPixels,
      }
    } catch (analysisError) {
      console.error('Edge analysis failed:', analysisError)
      return null
    }
  }

  const buildSettingsPayload = () => ({
    algorithm,
    blur,
    batchMode,
    parameters: {
      low,
      high,
      laplaceKsize,
      sobelKsize,
    },
    overlay: {
      enabled: overlayEnabled,
      mode: overlayEnabled ? overlayMode : 'NONE',
      color: overlayColor,
      opacity: overlayOpacity,
      thick: overlayThick,
    },
    contours: {
      enabled: enableContours,
      minArea: minContourArea,
      color: contourColor,
    },
  })

  const createShareSearchParams = () => {
    const params = new URLSearchParams()
    params.set('alg', algorithm)
    if (low) params.set('low', low)
    if (high) params.set('high', high)
    if (laplaceKsize || sobelKsize) {
      const kVal = algorithm === 'LAPLACIAN' ? laplaceKsize : algorithm === 'SOBEL' ? sobelKsize : laplaceKsize || sobelKsize
      if (kVal) params.set('ksize', kVal)
    }
    params.set('blur', String(blur))
    params.set('overlay', overlayEnabled ? overlayMode : 'NONE')
    params.set('ovColor', overlayColor)
    params.set('ovOpacity', String(overlayOpacity))
    params.set('ovThick', String(overlayThick))
    params.set('contours', String(enableContours))
    if (enableContours) {
      if (minContourArea) params.set('contourArea', minContourArea)
      if (contourColor) params.set('contourColor', contourColor)
    }
    params.set('batch', String(batchMode))
    params.set('tutorial', String(tutorialMode))
    return params
  }

  const blobToBase64 = (blob) =>
    new Promise((resolve, reject) => {
      const reader = new FileReader()
      reader.onloadend = () => {
        const result = reader.result
        if (typeof result === 'string') {
          const comma = result.indexOf(',')
          resolve(comma !== -1 ? result.slice(comma + 1) : result)
        } else {
          reject(new Error('Okuma sonucu beklenen formatta değil.'))
        }
      }
      reader.onerror = () => reject(reader.error ?? new Error('Blob okunamadı.'))
      reader.readAsDataURL(blob)
    })

  const copyShareLink = async () => {
    if (typeof window === 'undefined') {
      setShareMessage('Tarayıcı ortamı gerekli.')
      return
    }
    try {
      const params = createShareSearchParams()
      const newPath = `${window.location.pathname}?${params.toString()}${window.location.hash}`
      const shareUrl = `${window.location.origin}${newPath}`
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(shareUrl)
      } else {
        const textArea = document.createElement('textarea')
        textArea.value = shareUrl
        textArea.style.position = 'fixed'
        textArea.style.opacity = '0'
        document.body.appendChild(textArea)
        textArea.focus()
        textArea.select()
        document.execCommand('copy')
        document.body.removeChild(textArea)
      }
      window.history.replaceState(null, '', newPath)
      setShareMessage('Paylaşım linki kopyalandı.')
    } catch (err) {
      console.error('Share link error:', err)
      setShareMessage('Paylaşım linki kopyalanamadı.')
    }
  }

  const downloadShareJson = async () => {
    try {
      const payload = {
        version: '1.0',
        generatedAt: new Date().toISOString(),
        settings: buildSettingsPayload(),
        analysis: analysis ?? null,
      }
      if (resultBlob) {
        const base64 = await blobToBase64(resultBlob)
        payload.result = {
          mime: resultBlob.type || 'image/png',
          size: resultBlob.size,
          base64,
        }
      }
      const jsonBlob = new Blob([JSON.stringify(payload, null, 2)], {
        type: 'application/json',
      })
      const url = URL.createObjectURL(jsonBlob)
      const anchor = document.createElement('a')
      anchor.href = url
      anchor.download = `edge-share-${algorithm.toLowerCase()}.json`
      document.body.appendChild(anchor)
      anchor.click()
      document.body.removeChild(anchor)
      URL.revokeObjectURL(url)
      setShareMessage('JSON dosyası indirildi.')
    } catch (err) {
      console.error('Share JSON error:', err)
      setShareMessage('JSON indirilemedi.')
    }
  }

  return (
    <main className="container">
      <button
        type="button"
        className={`tutorial-floating${tutorialMode ? ' active' : ''}`}
        onClick={() => {
          const next = !tutorialMode
          setTutorialMode(next)
          if (typeof window !== 'undefined') {
            const params = createShareSearchParams()
            params.set('tutorial', String(next))
            const newPath = `${window.location.pathname}?${params.toString()}${window.location.hash}`
            window.history.replaceState(null, '', newPath)
          }
        }}
        title={tutorialMode ? i18n.t('tutorial.toggleOff') : i18n.t('tutorial.toggle')}
        aria-pressed={tutorialMode}
        aria-label={i18n.t('tutorial.ariaLabel')}
      >
        ?
      </button>
      <header>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' }}>
          <div style={{ flex: 1 }}>
            <h1>{i18n.t('title')}</h1>
            <p>{i18n.t('subtitle')}</p>
          </div>
          <div style={{ marginLeft: '1rem' }}>
            <select
              value={language}
              onChange={(e) => {
                setLanguage(e.target.value)
                setLanguageState(e.target.value)
                window.location.reload()
              }}
              style={{ padding: '0.5rem', fontSize: '1rem' }}
            >
              <option value="tr">{i18n.languageNames.tr}</option>
              <option value="de">{i18n.languageNames.de}</option>
            </select>
          </div>
        </div>
      </header>

      <section className="panels">
        <article className="panel">
          <h2>{i18n.t('labels.original')}</h2>
          {batchMode ? (
            files.length ? (
              <div className="batch-summary">
                <p>{files.length} {i18n.t('messages.imagesSelected')}</p>
                <ul>
                  {files.slice(0, 4).map((item) => (
                    <li key={item.name}>{item.name}</li>
                  ))}
                  {files.length > 4 && (
                    <li>+{files.length - 4} {i18n.t('messages.otherFiles')}</li>
                  )}
                </ul>
              </div>
            ) : (
              <div className="empty-state">{i18n.t('messages.selectImagesFirst')}</div>
            )
          ) : previewUrl ? (
            <img src={previewUrl} alt={i18n.t('labels.original')} />
          ) : (
            <div className="empty-state">{i18n.t('messages.noImageSelectedYet')}</div>
          )}
        </article>

        <article className="panel">
          <h2>{i18n.t('labels.result')}</h2>
          {batchMode ? (
            batchDownloadUrl ? (
              <>
                <div className="batch-result">
                  <p>
                    {processedFileNames.length} {i18n.t('messages.imagesProcessed')}
                  </p>
                  <ul>
                    {processedFileNames.slice(0, 6).map((name) => (
                      <li key={name}>{name}</li>
                    ))}
                    {processedFileNames.length > 6 && (
                      <li>+{processedFileNames.length - 6} {i18n.t('messages.otherFiles')}</li>
                    )}
                  </ul>
                </div>
                <a
                  className="download-link"
                  href={batchDownloadUrl}
                  download="edges.zip"
                >
                  {i18n.t('labels.downloadZip')}
                </a>
              </>
            ) : (
              <div className="empty-state">
                {i18n.t('messages.batchResultWillAppear')}
              </div>
            )
          ) : resultUrl ? (
            <>
              {compareEnabled && previewUrl ? (
                <div className="compare-stage">
                  <img src={previewUrl} alt={i18n.t('labels.before')} className="compare-img" />
                  <div
                    className="compare-overlay"
                    style={{ width: `${compareSplit}%` }}
                  >
                    <img src={resultUrl} alt={i18n.t('labels.after')} className="compare-img" />
                  </div>
                  <div
                    className="compare-handle"
                    style={{ left: `${compareSplit}%` }}
                  />
                </div>
              ) : (
                <img src={resultUrl} alt={i18n.t('labels.after')} />
              )}
              {previewUrl && (
                <div className="compare-controls">
                  <label className="checkbox">
                    <input
                      type="checkbox"
                      checked={compareEnabled}
                      onChange={(event) => setCompareEnabled(event.target.checked)}
                    />
                    {i18n.t('labels.compare')}
                  </label>
                  {compareEnabled && (
                    <div className="slider-group">
                      <input
                        type="range"
                        min="0"
                        max="100"
                        value={compareSplit}
                        onChange={(event) => setCompareSplit(Number(event.target.value))}
                      />
                      <span>%{compareSplit}</span>
                    </div>
                  )}
                </div>
              )}
              {analysis && (
                <div className="analysis-block">
                  <div className="analysis-head">
      <div>
                      <span className="analysis-label">{i18n.t('hints.averageIntensity')}</span>
                      <strong>{analysis.mean.toFixed(1)}</strong>
                    </div>
                    <div>
                      <span className="analysis-label">{i18n.t('hints.edgeCoverage')}</span>
                      <strong>{Math.round(analysis.nonZeroRatio * 100)}%</strong>
                    </div>
                    <div>
                      <span className="analysis-label">{i18n.t('hints.pixelCount')}</span>
                      <strong>{analysis.totalPixels.toLocaleString('tr-TR')}</strong>
                    </div>
                  </div>
                  <div className="histogram" role="presentation">
                    {analysis.normalized.map((value, idx) => (
                      <span
                        key={idx}
                        className="histogram-bar"
                        style={{ height: `${value}%` }}
                        title={`${idx} - ${analysis.bins[idx]}`}
                      />
                    ))}
                  </div>
                  <small className="histogram-note">
                    {i18n.t('hints.histogramNote')}
                  </small>
                </div>
              )}
              <a className="download-link" href={resultUrl} download={downloadName}>
                {i18n.t('labels.download')}
              </a>
            </>
          ) : (
            <div className="empty-state">
              {i18n.t('messages.resultWillAppear')}
      </div>
          )}
        </article>
      </section>

      <form className="controls" onSubmit={handleSubmit}>
        <fieldset className={`accordion-section ${tutorialMode ? 'tutorial-highlight' : ''} ${accordionOpen.image ? 'open' : 'closed'}`}>
          <legend 
            onClick={() => setAccordionOpen({...accordionOpen, image: !accordionOpen.image})}
            style={{ cursor: 'pointer', userSelect: 'none' }}
          >
            <span className="accordion-toggle">{accordionOpen.image ? '▼' : '▶'}</span>
            {i18n.t('sections.image')}
          </legend>
          <div className="accordion-content">
          <label className="checkbox batch-toggle">
            <input
              type="checkbox"
              checked={batchMode}
              onChange={(event) => handleBatchToggle(event.target.checked)}
            />
              {i18n.t('labels.batchMode')}
          </label>
          {batchMode ? (
            <>
              <label className="file-input">
                {i18n.t('labels.selectImages')}
                <input
                  type="file"
                  accept="image/*"
                  multiple
                  onChange={handleBatchFilesChange}
                />
              </label>
              {files.length ? (
                <div className="file-list">
                  {files.slice(0, 4).map((item) => (
                    <span key={item.name}>
                      {item.name} · {(item.size / 1024).toFixed(1)} KB
                    </span>
                  ))}
                  {files.length > 4 && (
                    <span>+{files.length - 4} {i18n.t('messages.otherFiles')}</span>
                  )}
                </div>
              ) : (
                <span className="file-hint">
                  {i18n.t('messages.canSelectMultiple')}
                </span>
              )}
            </>
          ) : (
            <>
              <label className="file-input">
                {i18n.t('labels.selectImage')}
                <input type="file" accept="image/*" onChange={handleFileChange} />
              </label>
              <div style={{ marginTop: '0.5rem', display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
                {!cameraActive ? (
                  <button
                    type="button"
                    onClick={startCamera}
                    style={{ padding: '0.5rem 1rem', fontSize: '0.9rem' }}
                  >
                    📷 {i18n.t('labels.openCamera') || 'Kamerayı Aç'}
                  </button>
                ) : (
                  <>
                    <button
                      type="button"
                      onClick={capturePhoto}
                      style={{ padding: '0.5rem 1rem', fontSize: '0.9rem', backgroundColor: '#28a745', color: 'white' }}
                    >
                      📸 {i18n.t('labels.capturePhoto') || 'Fotoğraf Çek'}
                    </button>
                    <button
                      type="button"
                      onClick={stopCamera}
                      style={{ padding: '0.5rem 1rem', fontSize: '0.9rem' }}
                    >
                      ❌ {i18n.t('labels.closeCamera') || 'Kamerayı Kapat'}
                    </button>
                  </>
                )}
              </div>
              {cameraActive && (
                <div style={{ marginTop: '0.5rem', width: '100%', maxWidth: '400px' }}>
                  <video
                    ref={(el) => {
                      setVideoRef(el)
                      if (el && cameraStream) {
                        el.srcObject = cameraStream
                      }
                    }}
                    autoPlay
                    playsInline
                    style={{ width: '100%', borderRadius: '4px', border: '1px solid #ddd' }}
                  />
                </div>
              )}
              {file && (
                <span className="file-name">
                  {file.name} · {(file.size / 1024).toFixed(1)} KB
                </span>
              )}
            </>
          )}
          </div>
        </fieldset>

        <fieldset className={`accordion-section ${tutorialMode ? 'tutorial-highlight' : ''} ${accordionOpen.algorithm ? 'open' : 'closed'}`}>
          <legend 
            onClick={() => setAccordionOpen({...accordionOpen, algorithm: !accordionOpen.algorithm})}
            style={{ cursor: 'pointer', userSelect: 'none' }}
          >
            <span className="accordion-toggle">{accordionOpen.algorithm ? '▼' : '▶'}</span>
            {i18n.t('sections.algorithm')}
          </legend>
          <div className="accordion-content">
          <label>
              {i18n.t('labels.algorithm')}
            <select
              value={algorithm}
              onChange={(event) => {
                setAlgorithm(event.target.value)
                resetResult()
                setActivePreset(null)
              }}
            >
              {getAlgorithmOptions().map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </label>
          <label className="checkbox">
            <input
              type="checkbox"
              checked={blur}
              onChange={(event) => {
                setBlur(event.target.checked)
                resetResult()
                setActivePreset(null)
              }}
            />
            {i18n.t('labels.gaussianBlur')}
          </label>
          <div className="param-help">
            <span>{i18n.t('labels.parameterHelp')}</span>
            <ul>
              {(getParameterHints()[algorithm] ?? []).map((hint) => (
                <li key={hint.label}>
                  <strong>{hint.label}:</strong> {hint.description}
                </li>
              ))}
            </ul>
          </div>
          </div>
        </fieldset>

        <fieldset className={`accordion-section ${tutorialMode ? 'tutorial-highlight' : ''} ${accordionOpen.parameters ? 'open' : 'closed'}`}>
          <legend 
            onClick={() => setAccordionOpen({...accordionOpen, parameters: !accordionOpen.parameters})}
            style={{ cursor: 'pointer', userSelect: 'none' }}
          >
            <span className="accordion-toggle">{accordionOpen.parameters ? '▼' : '▶'}</span>
            {i18n.t('sections.parameters')}
          </legend>
          <div className="accordion-content">
          {autoSuggestion && (
            <div className="auto-suggestion">
              <div>
                <strong>{i18n.t('labels.autoSuggestion')}</strong>
                {suggestionNote && (
                  <span className="auto-note">{suggestionNote}</span>
                )}
              </div>
              <button type="button" onClick={applyAutoSuggestion}>
                {i18n.t('labels.applyAuto')}
        </button>
            </div>
          )}
          {presetsForAlgorithm.length > 0 && (
            <div className="preset-group">
              <span>{i18n.t('labels.readyPresets')}</span>
              <div className="preset-buttons">
                {presetsForAlgorithm.map((preset) => (
                  <button
                    key={preset.name}
                    type="button"
                    className={`preset-btn ${activePreset === preset.name ? 'active' : ''}`}
                    onClick={() => applyPreset(preset)}
                    title={preset.description}
                  >
                    {preset.name}
                  </button>
                ))}
              </div>
            </div>
          )}

          {customPresets.length > 0 && (
            <div className="preset-group">
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.5rem' }}>
                <span>{i18n.t('labels.savedPresets')}</span>
                <button
                  type="button"
                  className="delete-all-presets"
                  onClick={deleteAllCustomPresets}
                  title={i18n.t('labels.deleteAllPresets')}
                >
                  {i18n.t('labels.deleteAll')}
                </button>
              </div>
              <div className="custom-presets">
                {customPresets.map((preset) => (
                  <div key={preset.id} className="custom-preset-card">
                    <button
                      type="button"
                      className={`preset-btn ${activePreset === preset.name ? 'active' : ''}`}
                      onClick={() => applyPreset(preset)}
                    >
                      {preset.name}
                    </button>
                    <div className="custom-meta-row">
                      <span className="custom-meta">{preset.algorithm}</span>
                      {resolveOverlayLabel(preset.overlayMode) && (
                        <span className="custom-meta overlay-tag">
                          {resolveOverlayLabel(preset.overlayMode)}
                        </span>
                      )}
                    </div>
                    {preset.overlayColor && (
                      <span
                        className="overlay-chip"
                        style={{ backgroundColor: preset.overlayColor }}
                        title={`Overlay rengi: ${preset.overlayColor}`}
                      />
                    )}
                    <button
                      type="button"
                      className="delete-preset"
                      onClick={() => deleteCustomPreset(preset.id)}
                      title="Preset’i sil"
                    >
                      ×
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {algorithm === 'CANNY' && (
            <div className="fields">
              <label>
                {i18n.t('labels.lowThreshold')}
                <input
                  type="number"
                  min="0"
                  value={low}
                  onChange={(event) => {
                    setLow(event.target.value)
                    resetResult()
                    setActivePreset(null)
                  }}
                />
              </label>
              <label>
                {i18n.t('labels.highThreshold')}
                <input
                  type="number"
                  min="0"
                  value={high}
                  onChange={(event) => {
                    setHigh(event.target.value)
                    resetResult()
                    setActivePreset(null)
                  }}
                />
              </label>
            </div>
          )}

          {algorithm === 'LAPLACIAN' && (
            <div className="fields">
              <label>
                {i18n.t('labels.kernelSize')}
                <input
                  type="number"
                  min="1"
                  step="2"
                  value={laplaceKsize}
                  onChange={(event) => {
                    setLaplaceKsize(event.target.value)
                    resetResult()
                    setActivePreset(null)
                  }}
                />
              </label>
            </div>
          )}

          {algorithm === 'SOBEL' && (
            <div className="fields">
              <label>
                {i18n.t('labels.kernelSizeSobel')}
                <input
                  type="number"
                  min="1"
                  step="2"
                  value={sobelKsize}
                  onChange={(event) => {
                    setSobelKsize(event.target.value)
                    resetResult()
                    setActivePreset(null)
                  }}
                />
              </label>
      </div>
          )}

          {algorithm === 'SCHARR' && (
            <p className="note">
              {i18n.t('hints.scharrNote')}
            </p>
          )}

          <div className="overlay-settings">
            <h4>{i18n.t('labels.overlayAndStyle')}</h4>
            <label className="checkbox">
              <input
                type="checkbox"
                checked={overlayEnabled}
                onChange={(event) => {
                  const enabled = event.target.checked
                  resetResult()
                  setActivePreset(null)
                  setOverlayEnabled(enabled)
                  if (enabled) {
                    const modeToUse = lastOverlayMode && lastOverlayMode !== 'NONE' ? lastOverlayMode : defaultOverlay.mode
                    setOverlayMode(modeToUse)
                    setLastOverlayMode(modeToUse)
                  } else {
                    if (overlayMode !== 'NONE') {
                      setLastOverlayMode(overlayMode)
                    }
                    setOverlayMode('NONE')
                  }
                }}
              />
              {i18n.t('labels.applyOverlay')}
            </label>
            <div className="overlay-grid">
              <label>
                {i18n.t('labels.mode')}
                <select
                  value={overlayMode}
                  disabled={!overlayEnabled}
                  onChange={(event) => {
                    const value = event.target.value
                    setOverlayMode(value)
                    resetResult()
                    setActivePreset(null)
                    if (value !== 'NONE') {
                      setOverlayEnabled(true)
                      setLastOverlayMode(value)
                    } else {
                      setOverlayEnabled(false)
                      setLastOverlayMode((prev) => (overlayMode !== 'NONE' ? overlayMode : prev))
                    }
                  }}
                >
                  {getOverlayModes().map((mode) => (
                    <option key={mode.value} value={mode.value}>
                      {mode.label}
                    </option>
                  ))}
                </select>
              </label>

              <label className="overlay-color-control">
                {i18n.t('labels.color')}
                <div className="overlay-color-row">
                  <input
                    type="color"
                    value={overlayColor}
                    disabled={!overlayEnabled || overlayMode === 'NONE'}
                    onChange={(event) => {
                      setOverlayColor(event.target.value)
                      resetResult()
                      setActivePreset(null)
                    }}
                  />
                  <span
                    className="overlay-chip preview"
                    style={{ backgroundColor: overlayColor }}
                    aria-hidden="true"
                  />
      </div>
              </label>

              <div className="overlay-opacity-control">
                <label>
                  {i18n.t('labels.opacity')}
                  <input
                    type="range"
                    min="0"
                    max="100"
                    value={overlayOpacity}
                    disabled={!overlayEnabled || overlayMode === 'NONE'}
                    onChange={(event) => {
                      setOverlayOpacity(Number(event.target.value))
                      resetResult()
                      setActivePreset(null)
                    }}
                  />
                </label>
                <span>{overlayOpacity}%</span>
              </div>

              <label className="checkbox">
                <input
                  type="checkbox"
                  checked={overlayThick}
                  disabled={!overlayEnabled || overlayMode === 'NONE'}
                  onChange={(event) => {
                    setOverlayThick(event.target.checked)
                    resetResult()
                    setActivePreset(null)
                  }}
                />
                {i18n.t('labels.thickenEdges')}
              </label>
            </div>
          </div>

          <div className="contour-settings">
            <h4>{i18n.t('labels.contourHighlight')}</h4>
            <label className="checkbox">
              <input
                type="checkbox"
                checked={enableContours}
                onChange={(event) => {
                  setEnableContours(event.target.checked)
                  resetResult()
                  setActivePreset(null)
                }}
              />
              {i18n.t('labels.highlightContours')}
            </label>
            {enableContours && (
              <div className="contour-controls">
                <label>
                  {i18n.t('labels.minArea')}
                  <input
                    type="number"
                    min="0"
                    value={minContourArea}
                    onChange={(event) => {
                      setMinContourArea(event.target.value)
                      resetResult()
                      setActivePreset(null)
                    }}
                  />
                  <small>{i18n.t('hints.px2')}</small>
                </label>
                <label className="contour-color-control">
                  {i18n.t('labels.contourColor')}
                  <div className="overlay-color-row">
                    <input
                      type="color"
                      value={contourColor}
                      onChange={(event) => {
                        setContourColor(event.target.value)
                        resetResult()
                        setActivePreset(null)
                      }}
                    />
                    <span
                      className="overlay-chip preview"
                      style={{ backgroundColor: contourColor }}
                      aria-hidden="true"
                    />
                  </div>
                </label>
              </div>
            )}
          </div>
          </div>
        </fieldset>

        {error && <div className="error">{error}</div>}
        <div className="actions">
          <button type="submit" disabled={loading}>
            {loading ? i18n.t('labels.processing') : i18n.t('labels.runAlgorithm')}
          </button>
          <button
            type="button"
            className="secondary"
            onClick={() => {
              resetResult()
              setFile(null)
              setLow(defaultParams.low)
              setHigh(defaultParams.high)
              setLaplaceKsize(defaultParams.laplaceKsize)
              setSobelKsize(defaultParams.sobelKsize)
              setBlur(true)
              setAlgorithm('CANNY')
              setActivePreset(null)
              setCompareSplit(50)
              setCompareEnabled(false)
              setOverlayMode(defaultOverlay.mode)
              setOverlayColor(defaultOverlay.color)
              setOverlayOpacity(defaultOverlay.opacity)
              setOverlayThick(defaultOverlay.thick)
              setOverlayEnabled(false)
              setLastOverlayMode(defaultOverlay.mode)
              setEnableContours(false)
              setMinContourArea('100')
              setContourColor('#ff0000')
            }}
          >
            {i18n.t('labels.reset')}
          </button>
          <div className="share-actions">
            <button
              type="button"
              className="secondary"
              onClick={copyShareLink}
              disabled={loading}
            >
              {i18n.t('labels.copySettingsLink')}
            </button>
            <button
              type="button"
              className="secondary"
              onClick={downloadShareJson}
              disabled={loading}
            >
              {i18n.t('labels.saveAsJson')}
            </button>
          </div>
          <button type="button" className="outline" onClick={exportPresets}>
            {i18n.t('labels.exportPresets')}
          </button>
          <div className="save-preset">
            <input
              type="text"
              placeholder={i18n.t('labels.presetName')}
              value={presetName}
              onChange={(event) => setPresetName(event.target.value)}
            />
            <button type="button" onClick={saveCustomPreset}>
              {i18n.t('labels.savePreset')}
            </button>
          </div>
        </div>
      </form>
      {tutorialMode && (
        <aside className="tutorial-panel" role="complementary">
          <h3>{i18n.t('tutorial.title')}</h3>
          <section className="tutorial-section">
            <strong>{i18n.t('tutorial.image.title')}</strong>
            <p>
              {i18n.t('tutorial.image.text')}
            </p>
          </section>
          <section className="tutorial-section">
            <strong>{i18n.t('tutorial.algorithm.title')}</strong>
            <p>
              {i18n.t('tutorial.algorithm.text1')}
            </p>
            <p>
              {i18n.t('tutorial.algorithm.text2')}
            </p>
          </section>
          <section className="tutorial-section">
            <strong>{i18n.t('tutorial.parameters.title')}</strong>
            <p>
              {i18n.t('tutorial.parameters.text1')}
            </p>
            <p>
              {i18n.t('tutorial.parameters.text2')}
            </p>
          </section>
          <section className="tutorial-section">
            <strong>{i18n.t('tutorial.share.title')}</strong>
            <p>
              {i18n.t('tutorial.share.text1')}
            </p>
            <p>
              {i18n.t('tutorial.share.text2')}
            </p>
          </section>
        </aside>
      )}
      {shareMessage && <p className="share-message">{shareMessage}</p>}
    </main>
  )
}

export default App
