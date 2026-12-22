import { useState } from 'react'
import { qgisPreviewRule } from '../../qgisBridge.js'

const labels = {
  title: 'Build a conditional expression',
  sourceField: 'If field: ',
  chooseField: 'Select a field…',
  equals: 'equals this text',
  then: 'Use this value',
  otherwise: 'Otherwise use',
  preview: 'Preview rule',
  previewing: 'Previewing…',
  expression: 'QGIS expression',
  previewFailed: 'Could not preview the rule.',
  unknownField: 'This field no longer exists in the layer:',
  useExpression: 'Use this expression',
  fieldType: 'Input type',
  textInputLabel: 'Text',
  fieldValueFlavorText: 'Value from field',
  fieldInputLabel: 'Field',
  comparisonValue: 'Matches value',
  isNull: 'is NULL or Empty',
  operator: 'Operator',
  previewReady: 'Preview ready. No changes applied.',
  previewFailed: 'Could not preview the rule.',
  invalidPreview: 'QGIS returned an invalid expression.',
}


function buildRule({ sourceField, operator, compareValue, thenValue, elseValue }) {
  const source = { op: 'field', name: sourceField }

  let condition
  if (operator === 'is_null') {
    condition = { op: 'is_null', operand: source }
  } else {
    condition = { op: 'equals', left: source, right: compareValue }
  }

  return {
    version: 1,
    root: { op: 'if', when: condition, then: thenValue, else: elseValue },
  }
}


function RuleValueInput({ label, node, fields, onChange }) {
  function changeKind(kind) {
    if (kind === 'field') {
      onChange({ op: 'field', name: '' })
    } else {
      onChange({ op: 'literal', value: '' })
    }
  }

  return (
    <fieldset>
      <legend>{label}</legend>

      {node.op === 'field' ? (
        <label>
          <span style={{marginRight: '5px'}}>
            {labels.fieldInputLabel}
          </span>
          <select style={{marginRight: '20px'}}
            value={node.name}
            onChange={e => onChange({ op: 'field', name: e.target.value })}
          > 
            <option value=""> {labels.chooseField}</option>
            {fields.map(field => (
              <option key={field.name} value={field.name}>{field.name}</option>
            ))}
          </select>
        </label>
      ) : (
        <label>
          <span style={{marginRight: '5px'}}>
            {labels.textInputLabel}
          </span>
          <input style={{marginRight: '20px'}}
            value={node.value}
            onChange={e => onChange({ op: 'literal', value: e.target.value })}
          />
        </label>
      )}

      <label>
        <span style={{marginRight: '5px'}}>
          {labels.fieldType}
        </span>
        <select value={node.op} onChange={e => changeKind(e.target.value)}>
          <option value="literal">{labels.textInputLabel}</option>
          <option value="field">{labels.fieldValueFlavorText}</option>
        </select>
      </label>

    </fieldset>
  )
}


export default function ConditionalEditor({ layerId, fields, onUseExpression, onNotify }) {

  if (!Array.isArray(fields)) {
        throw new TypeError(`ConditionalEditor expected a field array; received: ${JSON.stringify(fields)}`)
  }

  const [draft, setDraft] = useState({
    sourceField: '',
    operator: 'equals',
    compareValue: { op: 'literal', value: '' },
    thenValue: { op: 'literal', value: '' },
    elseValue: { op: 'literal', value: '' },
  })

  const [preview, setPreview] = useState(null)
  const [error, setError] = useState('')
  const [previewing, setPreviewing] = useState(false)

  const usedValues = [draft.thenValue, draft.elseValue]
  if (draft.operator === 'equals') usedValues.push(draft.compareValue)

  const canPreview = Boolean(draft.sourceField) && usedValues.every(
    node => node.op !== 'field' || node.name !== ''
  )

  function updateDraft(key, value) {
    setDraft(previous => ({ ...previous, [key]: value }))
    setPreview(null)
    setError('')
  }

  async function previewRule() {
    if (!canPreview || previewing) return

    setPreviewing(true)
    setPreview(null)
    setError('')

    try {
      const result = await qgisPreviewRule(layerId, buildRule(draft))

      if (result.error !== null) {
        throw new Error(result.error)
      }

      if (typeof result.response !== 'string' || !result.response.trim()) {
        throw new TypeError(labels.invalidPreview)
      }
      setPreview(result.response)
      onNotify?.(labels.previewReady, 'success')
    } catch (err) {
      const reason = err instanceof Error ? err.message : String(err)
      const message = reason === 'rule.unknownField'
        ? labels.unknownField
        : `${labels.previewFailed} (${reason})`

      setError(message)
      onNotify?.(message, 'error')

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

        <label>
          {labels.operator}
          <select
            value={draft.operator}
            onChange={e => updateDraft('operator', e.target.value)}
          >
            <option value="equals">{labels.equals}</option>
            <option value="is_null">{labels.isNull}</option>
          </select>
        </label>

        {draft.operator === 'equals' && (
          <RuleValueInput
            label={labels.comparisonValue}
            node={draft.compareValue}
            fields={fields}
            onChange={node => updateDraft('compareValue', node)}
          />
        )}

        <RuleValueInput
          label={labels.then}
          node={draft.thenValue}
          fields={fields}
          onChange={node => updateDraft('thenValue', node)}
        />
        <RuleValueInput
          label={labels.otherwise}
          node={draft.elseValue}
          fields={fields}
          onChange={node => updateDraft('elseValue', node)}
        />

        <button
          type="button"
          disabled={!canPreview}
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

      {error && (
        <p className="error-text" role={onNotify ? undefined : 'alert'}>
          {error}
        </p>
      )}
    </section>
  )
}
