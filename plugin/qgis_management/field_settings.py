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
    return project.instance().crs()


def c_get_layer_crs(project: QgsProject, layer_id):
    if layer_id is None:
        return {"settings": {}, "error": "layer_id missing"}
    return project.mapLayer(layer_id).crs()


FIELD_SETTING_READERS = {
    "defaultValue": c_get_default_value,
    "value_field_index": c_get_value_field_index,
    "project_crs": c_get_project_crs,
    "layer_crs": c_get_layer_crs
    }


def p_get_layer_settings(project: QgsProject, layer_id, setting_keys):

    if layer_id is None:
        return {"settings": {}, "error": "layer_id not passed properly"}
    layer = project.mapLayer(layer_id)
    if layer is None:
        return {"settings": {}, "error": "The selected layer does not exists."}
    if not isinstance(layer, QgsVectorLayer) or not layer.isValid():
        return {"settings": {}, "error": "Select a valid vector layer"}
    if not setting_keys:
        return {"settings": {}, "error": "Settings selection not passed properly"}
    
    for key in setting_keys:
        if key not in FIELD_SETTING_READERS:
            return {"settings": {}, "error": f"Unknown field setting: {key}"}

    settings = {}
    settings[setting_keys] = FIELD_SETTING_READERS[setting_keys](layer_id)
        
    return {"settings": settings, "error": None}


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
        if key not in FIELD_SETTING_READERS:
            return {"settings": {}, "error": f"Unknown field setting: {key}"}

    fields = layer.fields()
    indices = {name: fields.indexFromName(name) for name in field_names}
    for name, index in indices.items():
        if index < 0:
            return {"settings": {}, "error": f"Field {name} does not exist"}

    settings = {}
    for name, index in indices.items():
        settings[name] = {
            key: FIELD_SETTING_READERS[key](layer, index)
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
        if not isinstance(crs_result, QgsCoordinateReferenceSystem):
            return {
                "crs":crs_result, 
                "error": f"Failed to get coordinate system recieved type {type(crs_result)}"
                }
    except Exception as error:
        return {"crs":crs_result, "error":str(f"{type(error).__name__}: {error}")}
    return {"crs":str(crs_result), "error":None}
