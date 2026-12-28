from functools import wraps
from traceback import format_exc

from qgis.PyQt.QtCore import (
    QObject, 
    pyqtSlot
)

from qgis.core import (
    Qgis,
    QgsMessageLog,
    QgsProject,
)

from qgis.utils import (
    plugins, 
    reloadPlugin
)

from .field_settings import (
    ManagementError,
    SettingsResult,
    p_read_field_setting,
    p_read_layer_setting,
    p_read_project_crs,
    p_set_field_default,
    require_vector_layer,
)

from .rule_compiler import p_preview_rule


def require_project() -> QgsProject:

    project = QgsProject.instance()

    if project is None:
        raise ManagementError("project.unavailable")

    return project

project = require_project()

def handle_bridge_errors(slot):

    @wraps(slot)
    def wrapped(*args, **kwargs) -> SettingsResult:

        try:
            return slot(*args, **kwargs)

        except ManagementError as error:
            return {"response": None, "error": str(error)}

        except Exception:
            QgsMessageLog.logMessage(
                f"{slot.__name__}\n{format_exc()}",
                "QGIS Management",
                Qgis.MessageLevel.Critical,
            )

            return {
                "response": None,
                "error": "bridge.unexpected",
            }

    return wrapped


class ProjectBridge(QObject):

    @pyqtSlot(result="QVariantMap")
    @handle_bridge_errors
    def b_list_current_layers(self) -> SettingsResult:

        project = require_project()
        layers = [
            {"name": layer.name(), "id": layer.id()}
            for layer in project.mapLayers().values()
        ]

        return {"response": layers, "error": None}


    @pyqtSlot(str, result="QVariantMap")
    @handle_bridge_errors
    def b_list_vector_layer_fields(
        self,
        layer_id: str,
    ) -> SettingsResult:

        project = require_project()
        layer = require_vector_layer(
            project,
            layer_id,
        )

        fields = [
            {"name": field.name(), "type": field.typeName()}
            for field in layer.fields()
        ]

        return {"response": fields, "error": None}


    @pyqtSlot(str, str, str, bool, bool, result="QVariantMap")
    @handle_bridge_errors
    def b_set_field_default(
        self,
        layer_id: str,
        field_name: str,
        expression: str,
        apply_on_update: bool,
        clear_default: bool,
    ) -> SettingsResult:
        
        project = require_project()
        return p_set_field_default(
            project,
            layer_id,
            field_name,
            expression,
            apply_on_update,
            clear_default,
        )


    @pyqtSlot(str, result="QVariantMap")
    @handle_bridge_errors
    def b_refresh_plugin(
        self,
        plugin_name: str,
    ) -> SettingsResult:

        if plugin_name != "qgis_management":
            raise ManagementError("plugin.invalidName")

        if not reloadPlugin(plugin_name):
            raise ManagementError("plugin.reloadFailed")

        plugins[plugin_name].open_window()

        return {"response": True, "error": None}


    @pyqtSlot(str, "QVariantMap", result="QVariantMap")
    @handle_bridge_errors
    def b_preview_rule(
        self,
        layer_id: str,
        rule: dict,
    ) -> SettingsResult:

        project = require_project()
        result = p_preview_rule(project, layer_id, rule)
        error = result["error"]

        if error is not None:

            QgsMessageLog.logMessage(
                f"{error['code']} at {error['path']}: {error['params']}",
                "QGIS Management",
                Qgis.MessageLevel.Info,
                notifyUser=False,
            )

            return {"response": None, "error": error["code"]}

        return {"response": result["expression"], "error": None}


    @pyqtSlot(result="QVariantMap")
    @handle_bridge_errors
    def b_get_project_crs(self) -> SettingsResult:

        project = require_project()
        return p_read_project_crs(project)


    @pyqtSlot(str, str, result="QVariantMap")
    @handle_bridge_errors
    def b_read_layer_setting(self, layer_id: str, setting_key: str) -> SettingsResult:

        project = require_project()
        return p_read_layer_setting(
            project,
            layer_id,
            setting_key,
        )


    @pyqtSlot(str, str, str, result="QVariantMap")
    @handle_bridge_errors
    def b_read_field_setting(self, layer_id: str, field_name: str, setting_key: str) -> SettingsResult:

        project = require_project()
        return p_read_field_setting(
            project,
            layer_id,
            field_name,
            setting_key,
        )

        

