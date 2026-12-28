"""Regression tests for production configuration fail-closed behavior."""

import unittest
from unittest.mock import patch

from config import Config


class ProductionConfigValidationTests(unittest.TestCase):
    def _production_config(self, **overrides):
        values = {
            "IS_PRODUCTION": True,
            "SECRET_KEY": "s" * 48,
            "DATABASE_URL": "postgresql://user:pass@localhost/teamfit",
            "CORS_ORIGINS": ["https://teamfit.example.com"],
            "FLASK_DEBUG": False,
            "JUDGE0_URL": "",
            "PISTON_URL": "",
            "PISTON_AUTH_HEADER": "",
            "PISTON_AUTH_TOKEN": "",
            "FIREBASE_PROJECT_ID": "teamfit-test",
            "FIREBASE_WEB_API_KEY": "public-test-key",
        }
        values.update(overrides)
        return patch.multiple(Config, **values)

    def test_accepts_valid_production_configuration(self):
        with self._production_config():
            Config.validate()

    def test_rejects_short_secret_key(self):
        with self._production_config(SECRET_KEY="too-short"):
            with self.assertRaisesRegex(RuntimeError, "SECRET_KEY"):
                Config.validate()

    def test_rejects_http_cors_origin(self):
        with self._production_config(CORS_ORIGINS=["http://teamfit.example.com"]):
            with self.assertRaisesRegex(RuntimeError, "HTTPS"):
                Config.validate()

    def test_rejects_localhost_cors_origin(self):
        with self._production_config(CORS_ORIGINS=["https://localhost.example.com"]):
            with self.assertRaisesRegex(RuntimeError, "explicit production CORS_ORIGINS"):
                Config.validate()

    def test_rejects_debug_mode(self):
        with self._production_config(FLASK_DEBUG=True):
            with self.assertRaisesRegex(RuntimeError, "FLASK_DEBUG"):
                Config.validate()

    def test_rejects_missing_firebase_configuration(self):
        with self._production_config(FIREBASE_PROJECT_ID=""):
            with self.assertRaisesRegex(RuntimeError, "FIREBASE_PROJECT_ID"):
                Config.validate()


if __name__ == "__main__":
    unittest.main()
