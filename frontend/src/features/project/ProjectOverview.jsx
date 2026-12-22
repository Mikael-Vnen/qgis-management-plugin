import { useState } from 'react'
import { qgisGetProjectCrs } from '../../qgisBridge.js'


export default function ProjectOverview({ project, onOpenLayer }) {
  const { layers, loading, refreshLayers } = project
  const [projectCrs, setProjectCrs] = useState(null)
  const [projectCrsError, setProjectCrsError] = useState(null)
  const [loadingCrs, setLoadingCrs] = useState(false)

  async function readProjectCrs() {
    setLoadingCrs(true)
    setProjectCrsError(null)
    setProjectCrs(null)

    try {
      const result = await qgisGetProjectCrs()

      if (result.error !== null) {
        throw new Error(result.error)
      }

      // Expect a CRS identifier, e.g. "EPSG:3067".
      if (typeof result.response !== 'string' || !result.response.trim()) {
        throw new TypeError('QGIS returned an invalid CRS identifier.')
      }

      setProjectCrs(result.response)

    } catch (err) {
      setProjectCrsError(err instanceof Error ? err.message : String(err))
    } finally {
      setLoadingCrs(false)
    }
  }

  return (
    <section id="project-layers">
      <h2>Project layers</h2>

      <button type="button" onClick={refreshLayers} disabled={loading}>
        {loading ? 'Loading layers…' : 'Refresh layers'}
      </button>

      {layers?.length === 0 && <p>This project has no layers.</p>}

      {layers?.length > 0 && (
        <ul>
          {layers.map(layer => (
            <li key={layer.id}>
              <button
                type="button"
                onClick={() => onOpenLayer(layer.id)}
                disabled={loading}
              >
                {layer.name}
              </button>{' '}
              <code>{layer.id}</code>
            </li>
          ))}
        </ul>
      )}

      <button type="button" onClick={readProjectCrs} disabled={loading || loadingCrs}>
        {loadingCrs ? 'Loading CRS…' : 'Get project CRS'}
      </button>

      {projectCrs && (
        <p>{projectCrs}</p>
      )}

      {projectCrsError && (
        <p className="error-text" role="alert">{projectCrsError}</p>
      )}

    </section>
  )
}
