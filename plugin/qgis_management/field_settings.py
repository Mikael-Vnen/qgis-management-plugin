from qgis.core import QgsVectorLayer
from qgis.core import QgsDefaultValue, QgsExpression, QgsProject, QgsCoordinateReferenceSystem


def c_get_default_value(layer: QgsVectorLayer, field_index: int) -> dict | None:
    rule = layer.defaultValueDefinition(field_index)

    if not rule.isValid():
        return None

    return {
        "expression": rule.expression(),
        "applyOnUpdate": rule.applyOnUpdate(),
    }


def c_get_value_field_index(project: QgsProject, layer_id, field_name):
    layer = project.mapLayer(layer_id)
    layer_fields = layer.fields()
    field_index = layer_fields.indexFromName(field_name)

    return field_index


def c_get_project_crs(project: QgsProject):
    return {"settings": project.crs(), "error": None}


def c_get_layer_crs(qgs_layers: QgsVectorLayer):
    if qgs_layers is None:
        return {"settings": {}, "error": "layer_id missing"}
    return {"settings":qgs_layers.crs().authid(), "error": None}


COLLECTOR_FUNCTION_INDEX = {
    "defaultValue": c_get_default_value,
    "value_field_index": c_get_value_field_index,
    "project_crs": c_get_project_crs,
    "layer_crs": c_get_layer_crs
    }


def p_get_layer_settings(project: QgsProject, layer_id, setting_keys):

    if layer_id is None:
        return {"layer_settings": {}, "error": "layer_id not passed properly"}
    
    layer = project.mapLayer(layer_id)

    if layer is None:
        return {"layer_settings": {}, "error": "The selected layer does not exists."}
    if not isinstance(layer, QgsVectorLayer) or not layer.isValid():
        return {"layer_settings": {}, "error": "Select a valid vector layer"}
    if not setting_keys:
        return {"layer_settings": {}, "error": "Settings selection not passed properly"}
    
    for key in setting_keys:
        if key not in COLLECTOR_FUNCTION_INDEX:
            return {"layer_settings": {}, "error": f"Unknown field setting: {key}"}

    settings = {}

    for key in setting_keys:
        try:
            settings[key] = COLLECTOR_FUNCTION_INDEX[key](layer)
        except Exception as error:
            return {"layer_settings": {}, "error": str(error)}
    return {"layer_settings": settings, "error": None}


def p_read_field_settings(project: QgsProject, layer_id, field_names, setting_keys):
    
    if layer_id is None:
        return {"settings": {}, "error": "layer_id not passed properly"}
    layer = project.mapLayer(layer_id)
    
    if layer is None:
        return {"settings": {}, "error": "The selected layer does not exists."}
    if not isinstance(layer, QgsVectorLayer) or not layer.isValid():
        return {"settings": {}, "error": "Select a valid vector layer"}
    if not field_names:
        return {"settings": {}, "error": "Field selection not passed properly"}
    if not setting_keys:
        return {"settings": {}, "error": "Settings selection not passed properly"}
    
    for key in setting_keys:
        if key not in COLLECTOR_FUNCTION_INDEX:
            return {"settings": {}, "error": f"Unknown field setting: {key}"}

    fields = layer.fields()
    indices = {name: fields.indexFromName(name) for name in field_names}
    for name, index in indices.items():
        if index < 0:
            return {"settings": {}, "error": f"Field {name} does not exist"}

    settings = {}
    for name, index in indices.items():
        settings[name] = {
            key: COLLECTOR_FUNCTION_INDEX[key](layer, index)
            for key in setting_keys
        }

    return {"settings": settings, "error": None}


def p_set_field_default(
        project: QgsProject, 
        layer_id, 
        field_name, 
        expression, 
        apply_on_update, 
        clear_default,
        ):

    layer = project.mapLayer(layer_id)
    if layer is None:
        return {"settings": {}, "error": "The selected layer does not exists."}
    if not isinstance(layer, QgsVectorLayer) or not layer.isValid():
        return {"settings": {}, "error": "Select a valid vector layer"}
    if not field_name:
        return {"settings": {}, "error": "Field selection not passed properly"}
    # Clearing default is done by passing empty string. This step needs to be skipped in that case.
    if not expression and not clear_default:
        return {"settings": {}, "error": "Field default value not passed properly"}
    if apply_on_update == None:
        return {"settings": {}, "error": "Apply on update not passed properly"}

    if expression.strip():
        parsed_expression = QgsExpression(expression)
        if parsed_expression.hasParserError():
            return {
                "settings": {},
                "error": parsed_expression.parserErrorString(),
            }
        default_expression = QgsDefaultValue(expression, apply_on_update)
    else:
        default_expression = QgsDefaultValue()

    layer_fields = layer.fields()

    field_index = layer_fields.indexFromName(field_name)

    layer.setDefaultValueDefinition(field_index, default_expression)
    project.setDirty(True)

    return {
        "settings": {field_name: {"defaultValue": c_get_default_value(layer, field_index),}},
        "error": None,
    }


def p_read_project_crs(project: QgsProject):
    try:
        crs_result = c_get_project_crs(project)
        if not isinstance(crs_result["settings"], QgsCoordinateReferenceSystem):
            return {
                "settings":None, 
                "error": f"Failed to get coordinate system recieved type {type(crs_result)}"
                }
        elif not bool(crs := crs_result["settings"].authid()):
            return {"settings":None, "error":str("Invalid or no CRS detected")}
    except Exception as error:
        return {"settings":None, "error":str(f"{type(error).__name__}: {error}")}
    return {"settings":crs, "error":None}


