import { useEffect, useState } from 'react'
import { qgisGetFieldsFromLayer, qgisReadLayerSetting  } from '../../qgisBridge.js'
import DefaultValueEditor from '../field-settings/DefaultValueEditor.jsx'

export default function LayerPage({ layer, onBack }) {
  const [fields, setFields] = useState(null)
  const [error, setError] = useState('')
  const [fieldName, setFieldName] = useState('')
  const [editorBusy, setEditorBusy] = useState(false)
  const [layerCrs, setLayerCrs] = useState(null)
  const [layerCrsError, setLayerCrsError] = useState('')

  useEffect(() => {
    let active = true

    async function loadFields() {
      try {
        const result = await qgisGetFieldsFromLayer(layer.id)

        if (result.error !== null) {
          throw new Error(result.error)
        }

        if (!Array.isArray(result.response)) {
          throw new TypeError('QGIS returned an invalid field list.')
        }

        // Ignore results if the effect has already been cleaned up.
        if (active) setFields(result.response)

      } catch (err) {
        if (active) {
          setError(err instanceof Error ? err.message : String(err))
        }
      }
    }

    loadFields()
    return () => {
      active = false
    }
  }, [layer.id])

  async function readLayerCrs() {
    if (editorBusy) return

    setEditorBusy(true)
    setLayerCrsError('')
    setLayerCrs(null)

    try {
      const result = await qgisReadLayerSetting(layer.id, 'layer_crs')

      if (result.error !== null) {
        throw new Error(result.error)
      }

      // Expect a CRS identifier, e.g. "EPSG:3067".
      if (typeof result.response !== 'string' || !result.response.trim()) {
        throw new TypeError('QGIS returned an invalid CRS identifier.')
      }

      setLayerCrs(result.response)

    } catch (err) {
      setLayerCrsError(err instanceof Error ? err.message : String(err))
    } finally {
      setEditorBusy(false)
    }
  }

  return (
    <section>
      <button type="button" className="refresh-button" onClick={onBack} disabled={editorBusy}>
        Back to layers
      </button>
      <h2>{layer.name}</h2>

      <button type="button" onClick={readLayerCrs} disabled={editorBusy}>
        {editorBusy ? 'Wait for request to finish' : 'Get layer CRS'}
      </button>

      {layerCrs && (
        <p>{layerCrs}</p>
      )}

      {layerCrsError && (
        <p className="error-text" role="alert">
          {layerCrsError}
        </p>
      )}

      <section className="align-left">
        {error && <p role="alert">{error}</p>}
        {!error && fields === null && <p role="status">Loading fields…</p>}
        {fields?.length === 0 && <p>This layer has no fields.</p>}

        {fields?.length > 0 && (
          <ul>
            {fields.map(field => (
              <li key={field.name}>
                <button
                  type="button"
                  onClick={() => setFieldName(field.name)}
                  disabled={editorBusy}
                  >
                  {field.name}
                </button>{' '}
                <code>{field.type}</code>
              </li>
            ))}
          </ul>
        )}

        {fieldName && (
          <DefaultValueEditor
          key={fieldName}
          layerId={layer.id}
          fieldName={fieldName}
          loading={editorBusy}
          onLoadingChange={setEditorBusy}
          fields={fields}
          />
        )}
      </section>
    </section>
  )
}
