from collections.abc import Callable
from typing import TypedDict
from unicodedata import category

from qgis.core import (
    QgsCoordinateReferenceSystem,
    QgsDefaultValue,
    QgsExpression,
    QgsFields,
    QgsProject,
    QgsVectorLayer,
)


class ManagementError(Exception):
    """An expected error whose message is a translation key."""


class SettingsResult(TypedDict):
    response: object
    error: str | None


def require_crs_id(crs: QgsCoordinateReferenceSystem) -> str:

    if not crs.isValid():
        raise ManagementError("crs.invalid")

    identifier = crs.authid()

    if not identifier:
        raise ManagementError("crs.missingIdentifier")

    return identifier


def require_vector_layer(project: QgsProject, layer_id: str,) -> QgsVectorLayer:

    if not isinstance(layer_id, str) or not layer_id.strip():
        raise ManagementError("layer.required")

    layer = project.mapLayer(layer_id)

    if layer is None:
        raise ManagementError("layer.notFound")

    if not isinstance(layer, QgsVectorLayer) or not layer.isValid():
        raise ManagementError("layer.invalidVector")

    return layer


def require_field_index(fields: QgsFields, field_name: str) -> int:

    if not isinstance(field_name, str) or not field_name.strip():
        raise ManagementError("field.required")

    index = fields.indexFromName(field_name)

    if index < 0:
        raise ManagementError("field.notFound")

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
    return require_crs_id(project.crs())


def c_get_layer_crs(layer: QgsVectorLayer):
    return require_crs_id(layer.crs())


FieldCollector = Callable[[QgsVectorLayer, int], object]
FIELD_VALUE_COLLECTORS: dict[str, FieldCollector] = {
    "defaultValue": c_get_default_value,
}


LayerCollector = Callable[[QgsVectorLayer], object]
LAYER_VALUE_COLLECTORS: dict[str, LayerCollector] = {
    "layer_crs": c_get_layer_crs
}


def p_read_layer_setting(project: QgsProject, layer_id: str, setting_key: str) -> SettingsResult:

    try:
        layer = require_vector_layer(project, layer_id)

        if (not isinstance(setting_key, str)):
            raise ManagementError("setting.settingKeyWrongFormat")
        elif (setting_key not in LAYER_VALUE_COLLECTORS):
            raise ManagementError("setting.settingKeyNotFound")

        result = LAYER_VALUE_COLLECTORS[setting_key](layer)

        return {"response": result, "error": None}

    except ManagementError as error:
        return {"response": None, "error": str(error)}


def p_read_field_setting(project: QgsProject, layer_id: str, field_name: str, setting_key: str) -> SettingsResult:

    try:
        layer = require_vector_layer(project, layer_id)
        index = require_field_index(layer.fields(), field_name)

        if (not isinstance(setting_key, str)):
            raise ManagementError("setting.settingKeyWrongFormat")
        elif (setting_key not in FIELD_VALUE_COLLECTORS):
            raise ManagementError("setting.settingKeyNotFound")

        result = FIELD_VALUE_COLLECTORS[setting_key](layer, index)

        return {"response": result, "error": None}

    except ManagementError as error:
        return {"response": None, "error": str(error)}


def p_set_field_default(
        project: QgsProject, 
        layer_id: str, 
        field_name: str, 
        expression: str, 
        apply_on_update: bool, 
        clear_default: bool = False,
) -> SettingsResult:


    def _build_default(
        expression: str,
        apply_on_update: bool,
    ) -> QgsDefaultValue:

        if not isinstance(apply_on_update, bool):
            raise ManagementError("default.invalidApplyOnUpdate")

        if not isinstance(expression, str):
            raise ManagementError("default.invalidExpression")

        if all(ch.isspace() or category(ch) in {"Cc", "Cf"} for ch in expression):
            raise ManagementError("default.emptyExpression")

        if QgsExpression(expression).hasParserError():
            raise ManagementError("default.invalidExpression")

        return QgsDefaultValue(expression, apply_on_update)

    try:
        if not isinstance(clear_default, bool):
            raise ManagementError("default.invalidClearFlag")

        if clear_default:
            definition = QgsDefaultValue()
        else:
            definition = _build_default(expression, apply_on_update)

        layer = require_vector_layer(project, layer_id)
        index = require_field_index(layer.fields(), field_name)

        layer.setDefaultValueDefinition(index, definition)
        project.setDirty(True)

        result = c_get_default_value(layer, index)

        return {"response": result, "error": None}

    except ManagementError as error:
        return {"response": None, "error": str(error)}


def p_read_project_crs(project: QgsProject) -> SettingsResult:

    try:
        result = c_get_project_crs(project)

        return {"response": result, "error": None}

    except ManagementError as error:
        return {"response": None, "error": str(error)}


