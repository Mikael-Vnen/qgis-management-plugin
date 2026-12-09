import { useState } from 'react'
import { qgisGetProjectCrs, qgisReadLayerSettings } from '../../qgisBridge.js'


export default function ProjectOverview({ project, onOpenLayer }) {
  const { layers, loading, refreshLayers } = project
  const [projectCrs, setProjectCrs] = useState(null)
  const [projectCrsError, setProjectCrsError] = useState(null)

  async function readProjectCrs() {
    setProjectCrsError(null)
    setProjectCrs(null)
    const result = await qgisGetProjectCrs()

    if (result.error !== null){
      setProjectCrsError('Failed to get crs, instead got error: ' + result.error)
      return
    }
    
    setProjectCrs(result.crs)   
  }

  async function readLayerCrs(layerId, settingKeys) {
    const result = await qgisReadLayerSettings()

    if (result.error !== null){
      setProjectCrsError('Failed to get crs, instead got error: ' + result.error)
      return
    }
    
    setProjectCrs(result.crs)   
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

      <button type="button" onClick={readProjectCrs} disabled={loading}>
        {loading ? 'Loading layers…' : 'Get project CRS'}
      </button>

      {projectCrs === null && <p></p>}
      {projectCrs !== null && <p>{projectCrs}</p>}

      {projectCrsError === null && <p></p>}
      {projectCrsError !== null && <p className='error-text'>{projectCrsError}</p>}

    </section>
  )
}
