import { useEffect, useMemo, useState } from 'react'
import './App.css'

const algorithmOptions = [
  { value: 'CANNY', label: 'Canny' },
  { value: 'LAPLACIAN', label: 'Laplacian' },
  { value: 'SOBEL', label: 'Sobel' },
  { value: 'SCHARR', label: 'Scharr' },
]

const presetOptions = {
  CANNY: [
    { name: 'Soft edges', description: 'Düşük eşikler, blur açık', low: 50, high: 150, blur: true },
    { name: 'Balanced', description: 'Varsayılan değerler', low: 100, high: 200, blur: true },
    { name: 'Hard edges', description: 'Yüksek eşikler, blur kapalı', low: 150, high: 250, blur: false },
  ],
  LAPLACIAN: [
    { name: 'Fine detail', description: '3×3 kernel, blur açık', ksize: 3, blur: true },
    { name: 'Bold edges', description: '5×5 kernel, blur kapalı', ksize: 5, blur: false },
  ],
  SOBEL: [
    { name: 'Balanced', description: '3×3 kernel, blur açık', ksize: 3, blur: true },
    { name: 'Strong gradients', description: '5×5 kernel, blur kapalı', ksize: 5, blur: false },
  ],
  SCHARR: [
    { name: 'Standard', description: 'Blur açık', blur: true },
    { name: 'Raw gradients', description: 'Blur kapalı', blur: false },
  ],
}

const defaultParams = {
  low: '100',
  high: '200',
  laplaceKsize: '3',
  sobelKsize: '3',
}

function App() {
  const [file, setFile] = useState(null)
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

  useEffect(() => {
    if (!file) {
      setPreviewUrl('')
      return undefined
    }
    const url = URL.createObjectURL(file)
    setPreviewUrl(url)
    return () => URL.revokeObjectURL(url)
  }, [file])

  useEffect(() => {
    return () => {
      if (resultUrl) {
        URL.revokeObjectURL(resultUrl)
      }
    }
  }, [resultUrl])

  const handleFileChange = (event) => {
    setError('')
    const newFile = event.target.files?.[0]
    if (!newFile) {
      setFile(null)
      setActivePreset(null)
      return
    }
    setFile(newFile)
  }

  const downloadName = useMemo(
    () => `edges-${algorithm.toLowerCase()}.png`,
    [algorithm],
  )

  const handleSubmit = async (event) => {
    event.preventDefault()
    if (!file) {
      setError('Önce bir görsel seçin.')
      return
    }
    setLoading(true)
    setError('')

    const params = new FormData()
    params.append('file', file)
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

    try {
      const response = await fetch('/api/edges/detect', {
        method: 'POST',
        body: params,
      })
      if (!response.ok) {
        const message = await response.text()
        throw new Error(message || `HTTP ${response.status}`)
      }
      const blob = await response.blob()
      if (resultUrl) {
        URL.revokeObjectURL(resultUrl)
      }
      const url = URL.createObjectURL(blob)
      setResultUrl(url)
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
    setResultUrl('')
    setError('')
    setCompareEnabled(false)
  }

  const applyPreset = (preset) => {
    resetResult()
    setActivePreset(preset.name)
    if (preset.low !== undefined) {
      setLow(String(preset.low))
    }
    if (preset.high !== undefined) {
      setHigh(String(preset.high))
    }
    if (preset.ksize !== undefined) {
      if (algorithm === 'LAPLACIAN') {
        setLaplaceKsize(String(preset.ksize))
      } else if (algorithm === 'SOBEL') {
        setSobelKsize(String(preset.ksize))
      }
    }
    if (preset.blur !== undefined) {
      setBlur(Boolean(preset.blur))
    }
  }

  const presetsForAlgorithm = presetOptions[algorithm] ?? []

  return (
    <main className="container">
      <header>
        <h1>Kenar Tespiti Stüdyosu</h1>
        <p>
          Görselinizi yükleyin, algoritmayı seçin ve parametreleri özelleştirin.
          Sonucu önizleyebilir, karşılaştırabilir ve indirebilirsiniz.
        </p>
      </header>

      <section className="panels">
        <article className="panel">
          <h2>Orijinal</h2>
          {previewUrl ? (
            <img src={previewUrl} alt="Orijinal önizleme" />
          ) : (
            <div className="empty-state">Henüz bir görsel seçilmedi</div>
          )}
        </article>

        <article className="panel">
          <h2>Sonuç</h2>
          {resultUrl ? (
            <>
              {compareEnabled && previewUrl ? (
                <div className="compare-stage">
                  <img src={previewUrl} alt="Öncesi" className="compare-img" />
                  <div
                    className="compare-overlay"
                    style={{ width: `${compareSplit}%` }}
                  >
                    <img src={resultUrl} alt="Sonuç görseli" className="compare-img" />
                  </div>
                  <div
                    className="compare-handle"
                    style={{ left: `${compareSplit}%` }}
                  />
                </div>
              ) : (
                <img src={resultUrl} alt="Sonuç görseli" />
              )}
              {previewUrl && (
                <div className="compare-controls">
                  <label className="checkbox">
                    <input
                      type="checkbox"
                      checked={compareEnabled}
                      onChange={(event) => setCompareEnabled(event.target.checked)}
                    />
                    Öncesi / sonrası karşılaştır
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
              <a className="download-link" href={resultUrl} download={downloadName}>
                Sonucu indir
              </a>
            </>
          ) : (
            <div className="empty-state">
              İşlenmiş görsel burada görünecek
            </div>
          )}
        </article>
      </section>

      <form className="controls" onSubmit={handleSubmit}>
        <fieldset>
          <legend>1. Görsel</legend>
          <label className="file-input">
            Görsel seç
            <input type="file" accept="image/*" onChange={handleFileChange} />
          </label>
          {file && (
            <span className="file-name">
              {file.name} · {(file.size / 1024).toFixed(1)} KB
            </span>
          )}
        </fieldset>

        <fieldset>
          <legend>2. Algoritma</legend>
          <label>
            Seçim
            <select
              value={algorithm}
              onChange={(event) => {
                setAlgorithm(event.target.value)
                resetResult()
                setActivePreset(null)
              }}
            >
              {algorithmOptions.map((option) => (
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
            Gaussian blur uygula (gürültüyü azaltır)
          </label>
        </fieldset>

        <fieldset>
          <legend>3. Parametreler</legend>
          {presetsForAlgorithm.length > 0 && (
            <div className="preset-group">
              <span>Hazır ayarlar:</span>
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

          {algorithm === 'CANNY' && (
            <div className="fields">
              <label>
                Düşük eşik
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
                Yüksek eşik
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
                Kernel boyutu (tek sayı)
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
                Kernel boyutu (1, 3, 5, ...)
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
              Scharr operatörü ksize için sabit 3×3 kullanır; ek ayar gerekmez.
            </p>
          )}
        </fieldset>

        {error && <div className="error">{error}</div>}
        <div className="actions">
          <button type="submit" disabled={loading}>
            {loading ? 'İşleniyor...' : 'Algoritmayı çalıştır'}
          </button>
          <button
            type="button"
            className="secondary"
            onClick={() => {
              setFile(null)
              setResultUrl('')
              setError('')
              setLow(defaultParams.low)
              setHigh(defaultParams.high)
              setLaplaceKsize(defaultParams.laplaceKsize)
              setSobelKsize(defaultParams.sobelKsize)
              setBlur(true)
              setAlgorithm('CANNY')
              setActivePreset(null)
              setCompareSplit(50)
              setCompareEnabled(false)
            }}
          >
            Sıfırla
          </button>
        </div>
      </form>
    </main>
  )
}

export default App
