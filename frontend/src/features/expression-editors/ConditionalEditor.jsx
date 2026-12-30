import { useState, useReducer } from 'react'
import { qgisPreviewRule } from '../../qgisBridge.js'
import ConditionGroup from './ConditionGroup.jsx'
import {
  conditionReducer,
  createConditionState,
} from './conditionReducer.js'

const labels = {
  title: 'Build a conditional expression',
  chooseField: 'Select a field…',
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
  previewReady: 'Preview ready. No changes applied.',
  previewFailed: 'Could not preview the rule.',
  invalidPreview: 'QGIS returned an invalid expression.',
}


function isValueReady(value) {
  // Empty text is valid, but an unselected field is not.
  if (value.op === 'literal') {
    return typeof value.value === 'string'
  }

  return value.op === 'field' && Boolean(value.name)
}


function buildCondition(node) {

  if (node.type === 'group') {
    if (node.operator !== 'and' && node.operator !== 'or') {
      return null
    }

    // Recursively convert every child into a compiler-compatible node.
    const conditions = node.children.map(buildCondition)

    // An incomplete child makes the entire group incomplete.
    if (conditions.length === 0 || conditions.includes(null)) {
      return null
    }

    return {
      op: node.operator,
      conditions,
    }
  }

  if (node.type !== 'condition' || !node.sourceField) {
    return null
  }

  const source = {
    op: 'field',
    name: node.sourceField,
  }

  const nullCheck = {
    op: 'is_null',
    operand: source,
  }

  const emptyCheck = {
    op: 'equals',
    left: source,
    right: { op: 'literal', value: '' },
  }

  switch (node.operator) {
    case 'is_null':
      return nullCheck

    case 'is_empty':
      return emptyCheck

    case 'is_null_or_empty':
      // Keep the OR together even when the parent group uses AND.
      return {
        op: 'or',
        conditions: [nullCheck, emptyCheck],
      }

    case 'equals':
      if (!isValueReady(node.compareValue)) return null

      return {
        op: 'equals',
        left: source,
        right: node.compareValue,
      }

    default:
      return null
  }
}


function buildRule(group, { thenValue, elseValue }) {

  if (!isValueReady(thenValue) || !isValueReady(elseValue)) {
    return null
  }

  const when = buildCondition(group)

  if (when === null) return null

  return {
    version: 1,
    root: {
      op: 'if',
      when,
      then: thenValue,
      else: elseValue,
    },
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

  const [conditions, dispatch] = useReducer(
    conditionReducer,
    undefined,
    createConditionState,
  )

  const [draft, setDraft] = useState({
    thenValue: { op: 'literal', value: '' },
    elseValue: { op: 'literal', value: '' },
  })

  const [preview, setPreview] = useState(null)
  const [error, setError] = useState('')
  const [previewing, setPreviewing] = useState(false)

  const rule = buildRule(conditions.root, draft)
  const canPreview = rule !== null


  function clearPreview() {
    setPreview(null)
    setError('')
  }


  function handleConditionAction(action) {
    dispatch(action)
    clearPreview()
  }


  function updateDraft(key, value) {
    setDraft(previous => ({ ...previous, [key]: value }))
    clearPreview()
  }

  async function previewRule() {
    if (!canPreview || previewing) return

    setPreviewing(true)
    clearPreview()

    try {
      const result = await qgisPreviewRule(layerId, rule)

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

        <ConditionGroup
          group={conditions.root}
          fields={fields}
          ValueInput={RuleValueInput}
          onAction={handleConditionAction}
        />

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
