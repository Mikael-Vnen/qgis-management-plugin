import { useState } from 'react'
import { qgisPreviewRule } from '../../qgisBridge.js'

const labels = {
  title: 'Build a conditional default',
  sourceField: 'If this field',
  chooseField: 'Select a field…',
  equals: 'equals this text',
  then: 'use this value',
  otherwise: 'otherwise use',
  preview: 'Preview rule',
  previewing: 'Previewing…',
  expression: 'QGIS expression',
  previewFailed: 'Could not preview the rule.',
  unknownField: 'This field no longer exists in the layer:',
  useExpression: 'Use this expression'
}

function buildRule({ sourceField, compareText, thenText, elseText }) {
  return {
    version: 1,
    root: {
      op: 'if',
      when: {
        op: 'equals',
        left: { op: 'field', name: sourceField },
        right: { op: 'literal', value: compareText },
      },
      then: { op: 'literal', value: thenText },
      else: { op: 'literal', value: elseText },
    },
  }
}

export default function RuleBuilder({ layerId, fields, onUseExpression  }) {

  if (!Array.isArray(fields)) {
        throw new TypeError(`RuleBuilder expected a field array; received: ${JSON.stringify(fields)}`)
  }

  const [draft, setDraft] = useState({
    sourceField: '',
    compareText: '',
    thenText: '',
    elseText: '',
  })
  
  const [preview, setPreview] = useState(null)
  const [error, setError] = useState('')
  const [previewing, setPreviewing] = useState(false)

  function updateDraft(key, value) {
    setDraft(previous => ({ ...previous, [key]: value }))
    setPreview(null)
    setError('')
  }

  async function previewRule() {
    if (!draft.sourceField || previewing) return

    setPreviewing(true)
    setPreview(null)
    setError('')

    try {
      const result = await qgisPreviewRule(layerId, buildRule(draft))

      if (result.error) {
        const { code, params } = result.error
        setError(
          code === 'rule.unknownField'
            ? `${labels.unknownField} ${params.name}`
            : `${labels.previewFailed} (${code})`
        )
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
    <section>
      <fieldset disabled={previewing}>
        <legend>{labels.title}</legend>

        <label>
          {labels.sourceField}
          <select
            value={draft.sourceField}
            onChange={event => updateDraft('sourceField', event.target.value)}
          >
            <option value="">{labels.chooseField}</option>
            {fields.map(field => (
              <option key={field.name} value={field.name}>{field.name}</option>
            ))}
          </select>
        </label>

        {['compareText', 'thenText', 'elseText'].map((key, index) => (
          <label key={key}>
            {[labels.equals, labels.then, labels.otherwise][index]}
            <input
              type="text"
              value={draft[key]}
              onChange={event => updateDraft(key, event.target.value)}
            />
          </label>
        ))}

        <button
          type="button"
          disabled={!draft.sourceField}
          onClick={previewRule}
        >
          {previewing ? labels.previewing : labels.preview}
        </button>

        {preview !== null && (
          <div>
            <p role="status">
              {labels.expression}: <code>{preview}</code>
            </p>
            <button type="button" onClick={() => onUseExpression(preview)}>
              {labels.useExpression}
            </button>
          </div>
        )}

      </fieldset>

      {error && <p role="alert">{error}</p>}
      {preview !== null && (
        <p role="status">{labels.expression}: <code>{preview}</code></p>
      )}
    </section>
  )
}
