import { useState } from 'react'
import { qgisPreviewRule } from '../../qgisBridge.js'

const labels = {
  title: 'Insert Common expressions',
  preset: 'Expression',
  preview: 'Preview expression',
  previewing: 'Previewing…',
  useExpression: 'Use this expression',
  previewFailed: 'Could not preview this expression.',
  previewReady: 'Preview ready. No changes applied.',
  invalidPreview: 'QGIS returned an invalid expression.',
}

// Each preset describes what the user sees and what the compiler receives.
const presets = {

  // snake_case for the buildNode parameter is intentional
  // Since it's used in a Python side match statement
  generateUuid: {
    label: 'Generate UUID',
    description: 'Generate a new identifier for a text field.',
    buildNode: () => ({ op: 'generate_uuid' }),
  },

  generateUuidNoBraces: {
    label: 'Generate UUID without braces',
    description: 'Generate a new identifier for a text field.',
    buildNode: () => ({ op: 'generate_uuid_no_braces' }),
  },

  generateEpochFromMs: {
    label: 'Current timestamp (milliseconds)',
    description: 'Use the current time in milliseconds since the Unix epoch.',
    buildNode: () => ({ op: 'generate_epoch_from_ms' }), 
  },


}

export default function CommonExpressionEditor({ layerId, onUseExpression, onNotify }) {
  const [presetId, setPresetId] = useState('generateUuid')
  const [preview, setPreview] = useState(null)
  const [error, setError] = useState('')
  const [previewing, setPreviewing] = useState(false)

  const preset = presets[presetId]

  function selectPreset(id) {
    setPresetId(id)
    setPreview(null)
    setError('')
  }

  async function previewExpression() {
    if (!layerId || previewing) return

    setPreview(null)
    setError('')
    setPreviewing(true)

    try {
      const rule = {
        version: 1,
        root: preset.buildNode(),
      }

      const result = await qgisPreviewRule(layerId, rule)

      if (result.error !== null) {
        throw new Error(result.error)
      }

      // The preview is expression text, even when the expression
      // itself would produce a numeric value.
      if (
        typeof result.response !== 'string' ||
        !result.response.trim()
      ) {
        throw new TypeError(labels.invalidPreview)
      }

      setPreview(result.response)
      onNotify?.(labels.previewReady, 'success')

    } catch (err) {
      const reason = err instanceof Error ? err.message : String(err)
      const message = `${labels.previewFailed} (${reason})`

      setError(message)
      onNotify?.(message, 'error')

    } finally {
      setPreviewing(false)
    }
  }

  return (
    <fieldset disabled={previewing}>
      <legend>{labels.title}</legend>

      <label>
        {labels.preset}{' '}
        <select
          value={presetId}
          onChange={event => selectPreset(event.target.value)}
        >
          {Object.entries(presets).map(([id, entry]) => (
            <option key={id} value={id}>{entry.label}</option>
          ))}
        </select>
      </label>

      <p>{preset.description}</p>

      <button type="button" onClick={previewExpression} disabled={!layerId}>
        {previewing ? labels.previewing : labels.preview}
      </button>

      {error && (
        <p className="error-text" role={onNotify ? undefined : 'alert'}>
          {error}
        </p>
      )}

      {preview !== null && (
        <div>
          <p role="status"><code>{preview}</code></p>
          <button type="button" onClick={() => onUseExpression(preview)}>
            {labels.useExpression}
          </button>
        </div>
      )}
    </fieldset>
  )
}
