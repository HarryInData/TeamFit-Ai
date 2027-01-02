"""Regression tests for production environment validation."""

import sys
import unittest
from pathlib import Path
from unittest.mock import patch

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from config import Config


class ProductionConfigValidationTests(unittest.TestCase):
    def validate_production_config(self, **overrides):
        settings = {
            "IS_PRODUCTION": True,
            "SECRET_KEY": "s" * 48,
            "DATABASE_URL": "postgresql://teamfit:test@localhost/teamfit",
            "CORS_ORIGINS": ["https://app.example.test"],
            "FLASK_DEBUG": False,
            "JUDGE0_URL": "",
            "PISTON_URL": "",
            "PISTON_AUTH_HEADER": "",
            "PISTON_AUTH_TOKEN": "",
            "FIREBASE_PROJECT_ID": "teamfit-test",
            "FIREBASE_WEB_API_KEY": "test-web-key",
        }
        settings.update(overrides)
        with patch.multiple(Config, **settings):
            Config.validate()

    def test_accepts_complete_production_configuration(self):
        self.validate_production_config(
            PISTON_URL="https://runner.example.test",
            PISTON_AUTH_HEADER="X-Runner-Token",
            PISTON_AUTH_TOKEN="p" * 40,
        )

    def test_rejects_short_secret_key(self):
        with self.assertRaisesRegex(RuntimeError, "SECRET_KEY"):
            self.validate_production_config(SECRET_KEY="too-short")

    def test_rejects_non_postgresql_database(self):
        with self.assertRaisesRegex(RuntimeError, "DATABASE_URL"):
            self.validate_production_config(DATABASE_URL="sqlite:///teamfit.db")

    def test_rejects_http_cors_origins(self):
        with self.assertRaisesRegex(RuntimeError, "must use HTTPS"):
            self.validate_production_config(CORS_ORIGINS=["http://app.example.test"])

    def test_rejects_debug_mode(self):
        with self.assertRaisesRegex(RuntimeError, "FLASK_DEBUG"):
            self.validate_production_config(FLASK_DEBUG=True)

    def test_rejects_piston_without_strong_gateway_credentials(self):
        with self.assertRaisesRegex(RuntimeError, "PISTON_AUTH_TOKEN"):
            self.validate_production_config(
                PISTON_URL="https://runner.example.test",
                PISTON_AUTH_HEADER="X-Runner-Token",
                PISTON_AUTH_TOKEN="short",
            )

    def test_rejects_missing_firebase_configuration(self):
        with self.assertRaisesRegex(RuntimeError, "FIREBASE_PROJECT_ID"):
            self.validate_production_config(FIREBASE_PROJECT_ID="")


if __name__ == "__main__":
    unittest.main()
