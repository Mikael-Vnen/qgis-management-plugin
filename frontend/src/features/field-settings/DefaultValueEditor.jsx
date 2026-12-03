import { useState, useEffect, useCallback } from 'react'
import RuleBuilder from './RuleBuilder.jsx'
import {useToast, ToastWindow} from '../project/Toast.jsx'
import {
  qgisReadFieldSettings,
  qgisSetFieldDefault,
  qgisPreviewRule,
} from '../../qgisBridge.js'

export default function DefaultValueEditor({
  layerId,
  fieldName,
  loading,
  onLoadingChange,
  fields
}) {
  const [defaults, setDefaults] = useState(null)
  const [defaultsError, setDefaultError] = useState('')
  const [expressionDraft, setExpressionDraft] = useState('')
  const [applyOnUpdateDraft, setApplyOnUpdateDraft] = useState(false)
  const [saveMessage, setSaveMessage] = useState('')
  const { toast, showToast, hideToast } = useToast();

  const defaultRule = defaults?.[fieldName]?.defaultValue

  const canEditDefault = Boolean(
    layerId &&
    fieldName &&
    defaults !== null &&
    defaultRule !== undefined
  )

  async function previewField() {
    const rule = {
      version: 1,
      root: { op: 'field', name: fieldName },
    }

    setPreviewText('Previewing…')

    try {
      const { expression, error } = await qgisPreviewRule(layerId, rule)
      setPreviewText(error ? JSON.stringify(error, null, 2) : expression)
    } catch (err) {
      setPreviewText(err instanceof Error ? err.message : String(err))
    }
  }

  async function applyFieldDefault(expression, applyOnUpdate, clearDefault = false) {

    if (loading) return

    setDefaultError('')
    setSaveMessage('')

    if (!canEditDefault) {
    setDefaultError('Retrieve the selected field’s default before editing.')
    return
    }

    onLoadingChange(true)

    try {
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

    const rule = result.settings[fieldName].defaultValue

    setDefaults(result.settings)
    setExpressionDraft(rule?.expression ?? '')
    setApplyOnUpdateDraft(rule?.applyOnUpdate ?? false)
    setSaveMessage('Applied in QGIS. Save the project to keep the change.')
    showToast('Applied in QGIS. Save the project to keep the change.', 'success')

    } catch (err) {
    setDefaultError(err instanceof Error ? err.message : String(err))
    } finally {
    onLoadingChange(false)
    }
  }

  const getFieldDefaults = useCallback(async () => {

    onLoadingChange(true)
    setDefaults(null)
    setDefaultError('')

    if (!layerId || !fieldName) {
        setDefaultError('Layer not selected')
        onLoadingChange(false)
        return
    } 
    
    try {
    const result = await qgisReadFieldSettings(
        layerId, 
        [fieldName], 
        ['defaultValue']
    )

    if (result.error !== null) {
        setDefaults(null)
        setDefaultError(result.error)
        showToast(result.error, 'success')
    } else {
        const rule = result.settings[fieldName].defaultValue
        setDefaults(result.settings)
        setExpressionDraft(rule?.expression ?? '')
        setApplyOnUpdateDraft(rule?.applyOnUpdate ?? false)
        setSaveMessage('')
    }
    } catch (err) {
    setDefaultError(err instanceof Error ? err.message : String(err))
    } finally {
    onLoadingChange(false)
    }
  }, [layerId, fieldName, onLoadingChange])

  useEffect(() => {
    getFieldDefaults()
  }, [getFieldDefaults])

  return (
    <section id="field-default-values">
      <h2>Field default values</h2>
      <h3>{fieldName}</h3>


        <RuleBuilder
          layerId={layerId}
          fields={fields}
          onUseExpression={(expression) => {
            setExpressionDraft(expression)
            setSaveMessage('')
            setDefaultError('')
          }}
        />

        <button type="button" onClick={getFieldDefaults} disabled={loading}>
          Refresh default value
        </button>

        {defaultsError && <p id="field-defaults-error" className="error-text" role="alert"> {defaultsError}</p>}
       
        {defaults === null ? (
          <p>Default values will be shown here</p>
        ) : defaultRule === null ? (
          <p>No QGIS default-value rule is configured for this field.</p>
        ) : defaultRule === undefined ? (
          <p role="alert">The response did not contain the requested setting.</p>
        ) : (
          <div>
            <p>Expression: <code>{defaultRule.expression}</code></p>
            <p>Apply on update: {defaultRule.applyOnUpdate ? 'Yes' : 'No'}</p>
          </div>
        )}

        {canEditDefault && (
          <fieldset disabled={loading} className="align-left">
            <legend bold>Edit default value</legend>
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
