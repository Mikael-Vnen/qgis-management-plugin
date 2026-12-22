import { useState, useEffect, useCallback } from 'react'
import ConditionalEditor from '../expression-editors/ConditionalEditor.jsx'
import CommonExpressionEditor from '../expression-editors/CommonExpressionEditor.jsx'
import {useToast, ToastWindow} from '../project/Toast.jsx'
import {
  qgisReadFieldSetting,
  qgisSetFieldDefault,
} from '../../qgisBridge.js'

export default function DefaultValueEditor({
  layerId,
  fieldName,
  loading,
  onLoadingChange,
  fields
}) {
  const { toast, showToast, hideToast } = useToast();
  // undefined = not retrieved, null = no default configured.
  const [defaultRule, setDefaultRule] = useState(undefined)
  const [defaultError, setDefaultError] = useState('')
  const [expressionDraft, setExpressionDraft] = useState('')
  const [applyOnUpdateDraft, setApplyOnUpdateDraft] = useState(false)
  const [saveMessage, setSaveMessage] = useState('')
  const [editorMode, setEditorMode] = useState('conditional')

  //const defaultRule = defaults?.[fieldName]?.defaultValue

  const canEditDefault = Boolean(
    layerId &&
    fieldName &&
    defaultRule !== undefined
  )

  const syncDefaultRule = useCallback((rule) => {

    // A null rule is valid and means no default is configured.
    // Otherwise, verify that the expected properties are present.
    if (
      rule !== null &&
      (
        typeof rule?.expression !== 'string' ||
        typeof rule?.applyOnUpdate !== 'boolean'
      )
    ) {
      throw new TypeError('QGIS returned an invalid default rule.')
    }

    // Synchronize the stored rule and editable form values.
    setDefaultRule(rule)
    setExpressionDraft(rule?.expression ?? '')
    setApplyOnUpdateDraft(rule?.applyOnUpdate ?? false)

  }, [])

  function handleUseExpression(expression) {
    setExpressionDraft(expression)
    setSaveMessage('')
    setDefaultError('')
  }

  function renderEditor() {
    switch (editorMode) {
      case 'conditional':
        return (
          <ConditionalEditor
            layerId={layerId}
            fields={fields}
            onUseExpression={handleUseExpression}
            onNotify={showToast}
          />
        )

      case 'commonExpression':
        return (
          <CommonExpressionEditor
            layerId={layerId}
            onUseExpression={handleUseExpression}
            onNotify={showToast}
          />
        )

      default:
        throw new Error(`Unknown editor mode: ${editorMode}`)
    }
  }

  async function applyFieldDefault(
    expression,
    applyOnUpdate,
    clearDefault = false,
  ) {
    if (loading) return

    setDefaultError('')
    setSaveMessage('')

    if (!canEditDefault) {
      const message = 'Retrieve the selected field’s default before editing.'
      setDefaultError(message)
      showToast(message, 'error')
      return
    }

    onLoadingChange(true)

    try {
      hideToast()
      const result = await qgisSetFieldDefault(
        layerId,
        fieldName,
        expression,
        applyOnUpdate,
        clearDefault,
      )

      if (result.error !== null) {
        throw new Error(result.error)
      }

      // Use the configuration returned by QGIS after writing.
      syncDefaultRule(result.response)

      const message = clearDefault
        ? 'Default cleared. Save the QGIS project to keep the change.'
        : 'Default applied. Save the QGIS project to keep the change.'

      setSaveMessage(message)
      showToast(message, 'success')

    } catch (err) {
      const message = err instanceof Error ? err.message : String(err)
      setDefaultError(message)
      showToast(message, 'error')
    } finally {
      onLoadingChange(false)
    }
  }

  const getFieldDefault = useCallback(async () => {

    onLoadingChange(true)
    setDefaultRule(undefined)
    setDefaultError('')
    setSaveMessage('')

    try {
      hideToast()
      const result = await qgisReadFieldSetting(
        layerId,
        fieldName,
        'defaultValue',
      )

      if (result.error !== null) {
        throw new Error(result.error)
      }

      syncDefaultRule(result.response)

    } catch (err) {
        const message = err instanceof Error ? err.message : String(err)
        setDefaultError(message)
        showToast(message, 'error')
    } finally {
      onLoadingChange(false)
    }

  }, [layerId, fieldName, onLoadingChange, syncDefaultRule, showToast, hideToast])

  useEffect(() => {
    getFieldDefault()
  }, [getFieldDefault])

  return (
    <section id="field-default-values">
      <h2>Field default values</h2>
      <h3>{fieldName}</h3>

        <fieldset>
          <legend>Build a default value</legend>

          <label>
            Editor
            <select
              value={editorMode}
              onChange={event => setEditorMode(event.target.value)}
            >
              <option value="conditional">Conditional rule</option>
              <option value="commonExpression">Generated value</option>
            </select>
          </label>

          {renderEditor()}

        </fieldset>

        <button type="button" onClick={getFieldDefault} disabled={loading}>
          Refresh default value
        </button>

        {defaultError && <p id="field-defaults-error" className="error-text" role="alert"> {defaultError}</p>}
       
        {defaultRule === undefined ? (
          loading && <p role="status">Loading default value…</p>
        ) : defaultRule === null ? (
          <p>No QGIS default-value rule is configured for this field.</p>
        ) : (
          <div>
            <p>Expression: <code>{defaultRule.expression}</code></p>
            <p>
              Apply on update: {defaultRule.applyOnUpdate ? 'Yes' : 'No'}
            </p>
          </div>
        )}

        {canEditDefault && (
          <fieldset disabled={loading} className="align-left">
            <legend> Edit default value </legend>
            <label htmlFor="default-expression"> QGIS expression</label>
            <div>
              <textarea
                id="default-expression"
                rows={3}
                value={expressionDraft}
                onChange={(event) => {
                  setExpressionDraft(event.target.value)
                  setSaveMessage('')
                }}
              />
            </div>
            
            <div>
              <label>
                <input
                  type="checkbox"
                  checked={applyOnUpdateDraft}
                  onChange={(event) => {
                    setApplyOnUpdateDraft(event.target.checked)
                    setSaveMessage('')
                  }}
                  />
                Apply when a feature is updated
              </label>
            </div>
            
            <div>
              <button
                type="button"
                disabled={!expressionDraft.trim()}
                onClick={() => applyFieldDefault(expressionDraft, applyOnUpdateDraft)}
                >
                Apply default
              </button>
            </div>
            
            <div>
              <button
                type="button"
                disabled={defaultRule === null}
                onClick={() => applyFieldDefault('', false, true)}
                >
                Clear default
              </button>
            </div>
          </fieldset>
        )}

        {saveMessage && <p role="status">{saveMessage}</p>}
      
    {toast && (
      <ToastWindow
        message={toast.message}
        type={toast.type}
        onClose={hideToast}
      />
    )}
    </section>
  )
}
