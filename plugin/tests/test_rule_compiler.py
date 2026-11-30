import unittest

from qgis.core import QgsExpression
from qgis_management.rule_compiler import RuleError, compile_rule


CROP_RULE = {
    "version": 1,
    "root": {
        "op": "if",
        "when": {
            "op": "equals",
            "left":  {"op": "field", "name": "crop_type"},
            "right": {"op": "literal", "value": "barley"},
        },
        "then": {"op": "literal", "value": "high"},
        "else": {"op": "literal", "value": "normal"},
    },
}


class RuleCompilerTests(unittest.TestCase):
    def test_conditional_default(self):
        text = compile_rule(CROP_RULE, {"crop_type"})
        self.assertEqual(text, """if(("crop_type" = 'barley'), 'high', 'normal')""")

        expression = QgsExpression(text)
        self.assertFalse(expression.hasParserError(), expression.parserErrorString())

    def test_apostrophe_survives_evaluation(self):
        rule = {"version": 1, "root": {"op": "literal", "value": "O'Brien"}}
        expression = QgsExpression(compile_rule(rule, set()))
        self.assertEqual(expression.evaluate(), "O'Brien")

    def test_missing_field_identifies_the_control(self):
        with self.assertRaises(RuleError) as caught:
            compile_rule(CROP_RULE, {"field_area"})

        self.assertEqual(caught.exception.code, "rule.unknownField")
        self.assertEqual(caught.exception.path, "root.when.left")
        self.assertEqual(caught.exception.params, {"name": "crop_type"})

