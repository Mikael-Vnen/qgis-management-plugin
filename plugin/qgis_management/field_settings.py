from unicodedata import category
from collections.abc import Callable
from qgis.core import (
    QgsDefaultValue, 
    QgsExpression,
    QgsProject, 
    QgsCoordinateReferenceSystem, 
    QgsFields,
    QgsVectorLayer
)


def require_vector_layer(
    project: QgsProject,
    layer_id: str,
) -> QgsVectorLayer:

    if not isinstance(layer_id, str) or not layer_id.strip():
        raise ValueError("Select a layer.")

    layer = project.mapLayer(layer_id)

    if layer is None:
        raise ValueError("The selected layer no longer exists.")

    if not isinstance(layer, QgsVectorLayer) or not layer.isValid():
        raise ValueError("Select a valid vector layer.")

    return layer


def require_field_index(
    fields: QgsFields,
    field_name: str,
) -> int:

    if not isinstance(field_name, str) or not field_name.strip():
        raise ValueError("Select a field.")

    index = fields.indexFromName(field_name)

    if index < 0:
        raise ValueError(
            f"Field '{field_name}' no longer exists. "
            "Refresh the field list."
        )

    return index


def c_get_default_value(layer: QgsVectorLayer, field_index: int) -> dict | None:
    rule = layer.defaultValueDefinition(field_index)

    if not rule.isValid():
        return None

    return {
        "expression": rule.expression(),
        "applyOnUpdate": rule.applyOnUpdate(),
    }


def c_get_project_crs(project: QgsProject):
    return {"settings": project.crs(), "error": None}


def c_get_layer_crs(layers: QgsVectorLayer):
    return {"settings":layers.crs().authid(), "error": None}


FieldCollector = Callable[[QgsVectorLayer, int], object]
FIELD_VALUE_COLLECTORS: dict[str, FieldCollector] = {
    "defaultValue": c_get_default_value,
}


LayerCollector = Callable[[QgsVectorLayer], object]
LAYER_VALUE_COLLECTORS: dict[str, LayerCollector] = {
    "layer_crs": c_get_layer_crs
}


def p_get_layer_settings(project: QgsProject, layer_id, setting_keys):

    try:
        layer = require_vector_layer(project, layer_id)
    except ValueError as error:
        return {"layer_settings": {}, "error": str(error)}
    
    if not setting_keys:
        return {"layer_settings": {}, "error": "Settings selection not passed properly"}
    
    for key in setting_keys:
        if key not in LAYER_VALUE_COLLECTORS:
            return {"layer_settings": {}, "error": f"Unknown field setting: {key}"}

    settings = {}

    for key in setting_keys:
        try:
            settings[key] = LAYER_VALUE_COLLECTORS[key](layer)
        except Exception as error:
            return {"layer_settings": {}, "error": str(error)}
    return {"layer_settings": settings, "error": None}


def p_read_field_settings(project: QgsProject, layer_id, field_names, setting_keys):
    if not field_names:
        return {"settings": {}, "error": "Field selection not passed properly"}
    if not setting_keys:
        return {"settings": {}, "error": "Settings selection not passed properly"}
    
    for key in setting_keys:
        if key not in FIELD_VALUE_COLLECTORS:
            return {"settings": {}, "error": f"Unknown field setting: {key}"}

    try:
        layer = require_vector_layer(project, layer_id)
        fields = layer.fields()

        indices = {
            name: require_field_index(fields, name)
            for name in field_names
        }

    except ValueError as error:
        return {"settings": {}, "error": str(error)}

    settings = {}
    for name, index in indices.items():
        settings[name] = {
            key: FIELD_VALUE_COLLECTORS[key](layer, index)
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

    # Clearing default is done by passing empty string. This step needs to be skipped in that case.
    if not expression and not clear_default:
        return {"settings": {}, "error": "Field default value not passed properly"}
    if apply_on_update == None:
        return {"settings": {}, "error": "Apply on update not passed properly"}

    if clear_default:
        default_expression = QgsDefaultValue()
    else:
        if apply_on_update is None:
            return {"settings": {}, "error": "Apply on update not passed properly"}

        # Check if the expression has only whitespace characters 
        # (spaces, tabs, formatting characters, including zero-width spaces)
        if all(ch.isspace() or category(ch) in {"Cc", "Cf"} for ch in expression):
            return {
                "settings": {},
                "error": "Got expression with only whitespace characters. Use Clear default button if you want to clear the field"
            }

        parsed_expression = QgsExpression(expression)
        if parsed_expression.hasParserError():
            return {
                "settings": {},
                "error": parsed_expression.parserErrorString(),
            }

        default_expression = QgsDefaultValue(expression, apply_on_update)

    try:
        layer = require_vector_layer(project, layer_id)
        field_index = require_field_index(layer.fields(), field_name)

    except ValueError as error:
        return {"settings": {}, "error": str(error)}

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


