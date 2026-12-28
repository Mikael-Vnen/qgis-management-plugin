from qgis.core import QgsExpression, QgsVectorLayer


class RuleError(ValueError):
    def __init__(self, code, path, **params):
        self.code = code
        self.path = path
        self.params = params
        super().__init__(f"{code} at {path}")


def compile_rule(rule: dict, available_fields: set[str]) -> str:
    if not isinstance(rule, dict) or "root" not in rule:
        raise RuleError("rule.invalidDocument", "$")

    version = rule.get("version")
    if type(version) is not int or version != 1:
        raise RuleError("rule.unsupportedVersion", "version")


    def compile_condition(node: object, path: str) -> str:
        match node:

            case {"op": "equals", "left": left, "right": right}:
                lhs = compile_node(left, f"{path}.left")
                rhs = compile_node(right, f"{path}.right")

                return f"({lhs} = {rhs})"

            case {"op": "is_null", "operand": operand}:
                expression = compile_node(operand, f"{path}.operand")

                return f"({expression} IS NULL)"

            case {"op": ("and" | "or") as operator, "conditions": conditions}:

                if not isinstance(conditions, list) or not conditions:
                    raise RuleError("rule.invalidGroup", f"{path}.conditions")

                # Each child can be a single condition or another group.
                parts = [
                    compile_condition(child, f"{path}.conditions[{index}]")
                    for index, child in enumerate(conditions)
                ]

                # A single condition doesn't require a logical operator.
                if len(parts) == 1:
                    return parts[0]

                # Parentheses preserve the user's grouping when
                # combining AND and OR operations.
                separator = " AND " if operator == "and" else " OR "

                return f"({separator.join(parts)})"

            case _:
                raise RuleError("rule.invalidNode", path)
            

    def compile_node(node: object, path: str) -> str:
        match node:
            case {"op": "field", "name": str() as name}:
                if name not in available_fields:
                    raise RuleError("rule.unknownField", path, name=name)
                return QgsExpression.quotedColumnRef(name)

            case {"op": "literal", "value": str() as value}:
                return QgsExpression.quotedValue(value)
            
            case {"op": "if", "when": condition, "then": yes, "else": no}:
                test = compile_node(condition, f"{path}.when")
                yes_expr = compile_node(yes, f"{path}.then")
                no_expr = compile_node(no, f"{path}.else")
                return f"if({test}, {yes_expr}, {no_expr})"

            case {"op": "generate_epoch_from_ms"}:
                return "epoch(now())"

            case {"op": "generate_uuid"}:
                return "uuid()"
            
            case {"op": "generate_uuid_no_braces"}:
                # Note it's important to use ' ' quotes, instead " " in the returned function
                # It's QGIS specific function not a Python one, so those quotes have different purpose.
                return "uuid('WithoutBraces')"

            # Delegate remaining operations to the condition compiler.
            case _:
                return compile_condition(node, path)

    return compile_node(rule["root"], "root")


def p_preview_rule(project, layer_id: str, rule: dict) -> dict:
    layer = project.mapLayer(layer_id)

    if layer is None:
        return {
            "expression": None,
            "error": {"code": "layer.notFound", "path": "layerId", "params": {}},
        }

    if not isinstance(layer, QgsVectorLayer) or not layer.isValid():
        return {
            "expression": None,
            "error": {"code": "layer.invalidVector", "path": "layerId", "params": {}},
        }

    available_fields = {field.name() for field in layer.fields()}

    try:
        expression = compile_rule(rule, available_fields)
    except RuleError as err:
        return {
            "expression": None,
            "error": {"code": err.code, "path": err.path, "params": err.params},
        }

    return {"expression": expression, "error": None}
