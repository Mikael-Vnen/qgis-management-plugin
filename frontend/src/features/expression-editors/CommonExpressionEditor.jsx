import { useState } from 'react'
import { qgisPreviewRule } from '../../qgisBridge.js'

const labels = {
  title: 'Insert Common expressions',
  preset: 'Expression',
  preview: 'Preview expression',
  previewing: 'Previewing…',
  useExpression: 'Use this expression',
  previewFailed: 'Could not preview this expression.',
}

// Each preset describes what the user sees and what the compiler receives.
const presets = {
  generateUuid: {
    label: 'Generate UUID',
    description: 'Generate a new identifier for a text field.',
    buildNode: () => ({ op: 'generate_uuid' }), // snake_case is intentional
  },

  generateUuidNoBraces: {
    label: 'Generate UUID without braces',
    description: 'Generate a new identifier for a text field.',
    buildNode: () => ({ op: 'generate_uuid_no_braces' }),
  },

  generateEpochFromMs: {
    label: 'Generate UUID from current system time',
    description: 'Generates UUID based on current system time',
    buildNode: () => ({ op: 'generate_epoch_from_ms' }), 
  },


}

export default function CommonExpressionEditor({ layerId, onUseExpression }) {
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
      const rule = { version: 1, root: preset.buildNode() }
      const result = await qgisPreviewRule(layerId, rule)

      if (result.error) {
        setError(`${labels.previewFailed} (${result.error.code})`)
      } else {
        setPreview(result.expression)
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err))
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

      {error && <p role="alert">{error}</p>}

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
