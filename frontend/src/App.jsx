import { 
  useState,
  useEffect, 
} from 'react'

import { 
  refreshPlugin, 
} from './qgisBridge.js'

import useProjectLayers from './features/project/useProjectLayers.js'
import ProjectOverview from './features/project/ProjectOverview.jsx'
import LayerPage from './features/layers/LayerPage.jsx'
import './App.css'

function App() {
  const [refreshError, setReError] = useState('')
  const project = useProjectLayers()
  const [layerId, setLayerId] = useState(null)
  const layer = project.layers?.find(item => item.id === layerId)

  useEffect(() => {
    if (layerId !== null && project.layers !== null && !layer) {
      setLayerId(null)
    }
  }, [layerId, project.layers, layer])

  async function callRefresh() {
    
    setReError('')
    const pluginName = 'qgis_management'
    try {
      const result = await refreshPlugin(pluginName)
      
      if (result == 'False'){
        setReError('Refresh returned false')
      } else {
        setReError(result)
      }
    } catch (err) {
      setReError(err instanceof Error ? err.message : String(err))
    } 
  }

  return (
    <>
      <section id="refresh-button">
        <button type="button" onClick={callRefresh}> 
          Reload plugin 
        </button>
        {refreshError && <p role="alert" className='error-text'> {refreshError}</p>}
      </section>

      {project.error && <p role="alert">{project.error}</p>}

      {layer ? (
        <LayerPage
          key={layer.id}
          layer={layer}
          onBack={() => setLayerId(null)}
        />
      ) : (
        <ProjectOverview
          project={project}
          onOpenLayer={setLayerId}
        />
      )}
    </>
  )
}

export default App
