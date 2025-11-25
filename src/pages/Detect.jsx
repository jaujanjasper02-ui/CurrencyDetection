import React, { useEffect, useMemo, useState } from 'react'
import ImageUploader from '../components/ImageUploader'
import PredictionCard from '../components/PredictionCard'
import { convert } from '../services/currency'

export default function Detect(){
  const [result, setResult] = useState(null)
  const [conversion, setConversion] = useState(null)
  const [converting, setConverting] = useState(false)
  const predictions = result && Array.isArray(result.predictions) ? result.predictions : []

  // Parse denomination from prediction.class (e.g. '50', 'RM50', '50 Dollar')
  function parseAmountFromPrediction(p) {
    if (!p) return null
    const c = p.class || p.label || ''
    if (!c) return null
    const s = String(c)
    // match numbers like 50, 50.5 or 10,000 (with commas)
    const m = s.match(/(\d{1,3}(?:,\d{3})*(?:\.\d+)?|\d+(?:\.\d+)?)/)
    if (m) return Number(String(m[1]).replace(/,/g, ''))
    return null
  }

  // When a new detection result arrives, automatically convert from USD -> PHILIPPINES
  useEffect(() => {
    let mounted = true
    async function autoConvert() {
      if (!result) return
      const first = predictions[0]
      // default to 1 USD if we can't parse a denomination
      let amt = parseAmountFromPrediction(first) || 1
      // clamp to reasonable range 1 - 10000 as requested
      if (amt < 1) amt = 1
      if (amt > 10000) amt = 10000
      setConverting(true)
      setConversion(null)
      try {
        const data = await convert('USD', 'PHP', amt)
        if (!mounted) return
        setConversion(data)
      } catch (err) {
        if (!mounted) return
        setConversion({ error: err.message || 'Conversion failed' })
      } finally {
        if (mounted) setConverting(false)
      }
    }

    autoConvert()
    return () => { mounted = false }
  }, [result])

  const predictionCards = useMemo(() => (
    predictions.map((p, i) => (
      <PredictionCard key={i} prediction={p} index={i} />
    ))
  ), [predictions])

  return (
    <div className="container">
      <h2>Currency Detection</h2>
      <ImageUploader onResult={setResult} />

      <div style={{display:'flex',gap:20,alignItems:'flex-start',flexWrap:'wrap',marginTop:18}}>
        <div style={{flex:1, minWidth:280}}>
          <h3>Predictions</h3>
          <div className="predictions">
            {predictions.length > 0 ? predictionCards : <div className="muted">No predictions yet</div>}
          </div>
        </div>

        <div style={{width:320}}>
          <h3>Conversion (USD → Philippine Peso)</h3>
          <div style={{display:'flex',flexDirection:'column',gap:8}}>
            <div className="muted">This app automatically converts detected US Dollar amounts to Philippine Peso.</div>
            <div style={{marginTop:8}}>
              {converting ? (
                <div>Converting...</div>
              ) : conversion ? (
                conversion.error ? (
                  // ✅ Clear error message with extra detail if available
                  <div className="error-box" style={{color:'red', fontWeight:'bold'}}>
                    ⚠️ Conversion Error: {conversion.error}
                    {conversion.detail ? (
                      <div style={{fontWeight:'normal', marginTop:4}}>
                        Details: {conversion.detail}
                      </div>
                    ) : null}
                  </div>
                ) : (
                  // ✅ Safe rendering – check each field type first
                  <div>
                    <div>
                      <strong>{conversion.query?.amount ?? 1} USD</strong> ≈{' '}
                      <strong>
                        {typeof conversion.result === 'object'
                          ? JSON.stringify(conversion.result)
                          : conversion.result}{' '}
                        Philippine Peso
                      </strong>
                    </div>
                    <div className="muted">Rate: {conversion.info?.rate ?? '—'}</div>
                    <div className="muted">Source: ExchangeRate-API</div>
                  </div>
                )
              ) : (
                <div className="muted">No conversion yet</div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
