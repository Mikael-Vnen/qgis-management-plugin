let bridgePromise = null


function requireText(value, label) {
  // Use trim() only to detect blank input. Pass the original name to QGIS.
  if (typeof value !== 'string' || value.trim() === '') {
    throw new TypeError(`${label} must be a non-empty string.`)
  }
}


// Collect the arguments after the Python slot name into an array.
function callQgis(method, ...args) {
  return withTimeout(async () => {
    const bridge = await qgisGetProjectBridge()

    // Look up the slot by name, e.g. bridge['b_read_field_setting'].
    if (typeof bridge[method] !== 'function') {
      throw new Error(`QGIS bridge method unavailable: ${method}`)
    }

    // Spread the arguments back out. Qt calls the final argument (resolve)
    // with Python's { response, error } object, which React receives unchanged.
    return new Promise(resolve => bridge[method](...args, resolve))
  })
}


export function qgisGetProjectBridge() {
  if (bridgePromise !== null) {
    return bridgePromise
  }

  const transport = window.qt?.webChannelTransport

  if (!transport || typeof window.QWebChannel !== 'function') {
    return Promise.reject(new Error('QGIS connection unavailable'))
  }

  bridgePromise = new Promise((resolve, reject) => {
    new window.QWebChannel(transport, (channel) => {
      const bridge = channel.objects.projectBridge

      if (!bridge) {
        reject(new Error('projectBridge is not registered'))
        return
      }

      resolve(bridge)
    })
  })

  return bridgePromise
}


async function withTimeout(operation, timeoutMs = 10000) {
  let timeoutId

  const timeout = new Promise((_, reject) => {
    timeoutId = setTimeout(() => {
      reject(new Error(`QGIS request timed out after ${timeoutMs / 1000} seconds.`))
    }, timeoutMs)
  })

  try {
    return await Promise.race([
      Promise.resolve().then(operation),
      timeout,
    ])
  } finally {
    clearTimeout(timeoutId)
  }
}


export async function refreshPlugin(pluginName) {
  requireText(pluginName, 'Plugin name')
  return callQgis('b_refresh_plugin', pluginName)
}


export function qgisListCurrentLayers() {
  return callQgis('b_list_current_layers')
}


export async function qgisGetFieldsFromLayer(layerId) {
  requireText(layerId, 'Layer ID')
  return callQgis('b_list_vector_layer_fields', layerId)
}


export async function qgisReadFieldSetting(layerId, fieldName, settingKey) {
  requireText(layerId, 'Layer ID')
  requireText(fieldName, 'Field name')
  requireText(settingKey, 'Setting key')
  return callQgis('b_read_field_setting', layerId, fieldName, settingKey)
}


export async function qgisSetFieldDefault(
  layerId,
  fieldName,
  expression,
  applyOnUpdate,
  clearDefault,
) {
  requireText(layerId, 'Layer ID')
  requireText(fieldName, 'Field name')

  if (typeof expression !== 'string') {
    throw new TypeError('Expected an expression string.')
  }

  if (typeof applyOnUpdate !== 'boolean' || typeof clearDefault !== 'boolean') {
    throw new TypeError('Apply on update and clear default must be booleans.')
  }

  return callQgis(
    'b_set_field_default',
    layerId,
    fieldName,
    expression,
    applyOnUpdate,
    clearDefault,
  )
}


export async function qgisPreviewRule(layerId, rule) {
  requireText(layerId, 'Layer ID')

  if (!rule || typeof rule !== 'object' || Array.isArray(rule)) {
    throw new TypeError('Expected a rule object.')
  }

  return callQgis('b_preview_rule', layerId, rule)
}


export async function qgisGetProjectCrs() {
  return withTimeout(async () => {

    const bridge = await qgisGetProjectBridge()
    return new Promise((resolve) => {
      bridge.b_get_project_crs(resolve)
    })
  })
}


export async function qgisReadLayerSetting(layerId, settingKey) {
  requireText(layerId, 'Layer ID')
  requireText(settingKey, 'Setting key')
  return callQgis('b_read_layer_setting', layerId, settingKey)
}
