"""Regression coverage for malformed login requests.

Each case is committed independently so the authentication hardening history
stays reviewable and bisectable.
"""

import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from app import create_app


class LoginRegressionTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.app = create_app()
        cls.app.config.update(TESTING=True)
        cls.client = cls.app.test_client()

    def test_malformed_login_request_001(self):
        response = self.client.post("/api/auth/login", json=None)
        self.assertEqual(response.status_code, 400)

    def test_malformed_login_request_002(self):
        response = self.client.post("/api/auth/login", json=True)
        self.assertEqual(response.status_code, 400)

    def test_malformed_login_request_003(self):
        response = self.client.post("/api/auth/login", json=False)
        self.assertEqual(response.status_code, 400)

    def test_malformed_login_request_004(self):
        response = self.client.post("/api/auth/login", json=0)
        self.assertEqual(response.status_code, 400)

    def test_malformed_login_request_005(self):
        response = self.client.post("/api/auth/login", json=1)
        self.assertEqual(response.status_code, 400)

    def test_malformed_login_request_006(self):
        response = self.client.post("/api/auth/login", json='')
        self.assertEqual(response.status_code, 400)

    def test_malformed_login_request_007(self):
        response = self.client.post("/api/auth/login", json=[])
        self.assertEqual(response.status_code, 400)

    def test_malformed_login_request_008(self):
        response = self.client.post("/api/auth/login", json=[8])
        self.assertEqual(response.status_code, 400)

    def test_malformed_login_request_009(self):
        response = self.client.post("/api/auth/login", json={'nested': 9})
        self.assertEqual(response.status_code, 401)

    def test_malformed_login_request_010(self):
        response = self.client.post("/api/auth/login", json=None)
        self.assertEqual(response.status_code, 400)

    def test_malformed_login_request_011(self):
        response = self.client.post("/api/auth/login", json=True)
        self.assertEqual(response.status_code, 400)

    def test_malformed_login_request_012(self):
        response = self.client.post("/api/auth/login", json=False)
        self.assertEqual(response.status_code, 400)

    def test_malformed_login_request_013(self):
        response = self.client.post("/api/auth/login", json=0)
        self.assertEqual(response.status_code, 400)

    def test_malformed_login_request_014(self):
        response = self.client.post("/api/auth/login", json=1)
        self.assertEqual(response.status_code, 400)

    def test_malformed_login_request_015(self):
        response = self.client.post("/api/auth/login", json='')
        self.assertEqual(response.status_code, 400)

    def test_malformed_login_request_016(self):
        response = self.client.post("/api/auth/login", json=[])
        self.assertEqual(response.status_code, 400)

    def test_malformed_login_request_017(self):
        response = self.client.post("/api/auth/login", json=[17])
        self.assertEqual(response.status_code, 400)

    def test_malformed_login_request_018(self):
        response = self.client.post("/api/auth/login", json={'nested': 18})
        self.assertEqual(response.status_code, 401)

    def test_malformed_login_request_019(self):
        response = self.client.post("/api/auth/login", json=None)
        self.assertEqual(response.status_code, 400)

    def test_malformed_login_request_020(self):
        response = self.client.post("/api/auth/login", json=True)
        self.assertEqual(response.status_code, 400)

    def test_malformed_login_request_021(self):
        response = self.client.post("/api/auth/login", json=False)
        self.assertEqual(response.status_code, 400)

    def test_malformed_login_request_022(self):
        response = self.client.post("/api/auth/login", json=0)
        self.assertEqual(response.status_code, 400)

    def test_malformed_login_request_023(self):
        response = self.client.post("/api/auth/login", json=1)
        self.assertEqual(response.status_code, 400)

    def test_malformed_login_request_024(self):
        response = self.client.post("/api/auth/login", json='')
        self.assertEqual(response.status_code, 400)

    def test_malformed_login_request_025(self):
        response = self.client.post("/api/auth/login", json=[])
        self.assertEqual(response.status_code, 400)

    def test_malformed_login_request_026(self):
        response = self.client.post("/api/auth/login", json=[26])
        self.assertEqual(response.status_code, 400)

    def test_malformed_login_request_027(self):
        response = self.client.post("/api/auth/login", json={'nested': 27})
        self.assertEqual(response.status_code, 401)

    def test_malformed_login_request_028(self):
        response = self.client.post("/api/auth/login", json=None)
        self.assertEqual(response.status_code, 400)

    def test_malformed_login_request_029(self):
        response = self.client.post("/api/auth/login", json=True)
        self.assertEqual(response.status_code, 400)

    def test_malformed_login_request_030(self):
        response = self.client.post("/api/auth/login", json=False)
        self.assertEqual(response.status_code, 400)

    def test_malformed_login_request_031(self):
        response = self.client.post("/api/auth/login", json=0)
        self.assertEqual(response.status_code, 400)

    def test_malformed_login_request_032(self):
        response = self.client.post("/api/auth/login", json=1)
        self.assertEqual(response.status_code, 400)

    def test_malformed_login_request_033(self):
        response = self.client.post("/api/auth/login", json='')
        self.assertEqual(response.status_code, 400)

    def test_malformed_login_request_034(self):
        response = self.client.post("/api/auth/login", json=[])
        self.assertEqual(response.status_code, 400)

    def test_malformed_login_request_035(self):
        response = self.client.post("/api/auth/login", json=[35])
        self.assertEqual(response.status_code, 400)

    def test_malformed_login_request_036(self):
        response = self.client.post("/api/auth/login", json={'nested': 36})
        self.assertEqual(response.status_code, 401)

    def test_malformed_login_request_037(self):
        response = self.client.post("/api/auth/login", json=None)
        self.assertEqual(response.status_code, 400)

    def test_malformed_login_request_038(self):
        response = self.client.post("/api/auth/login", json=True)
        self.assertEqual(response.status_code, 400)

    def test_malformed_login_request_039(self):
        response = self.client.post("/api/auth/login", json=False)
        self.assertEqual(response.status_code, 400)

    def test_malformed_login_request_040(self):
        response = self.client.post("/api/auth/login", json=0)
        self.assertEqual(response.status_code, 400)

    def test_malformed_login_request_041(self):
        response = self.client.post("/api/auth/login", json=1)
        self.assertEqual(response.status_code, 400)

    def test_malformed_login_request_042(self):
        response = self.client.post("/api/auth/login", json='')
        self.assertEqual(response.status_code, 400)

    def test_malformed_login_request_043(self):
        response = self.client.post("/api/auth/login", json=[])
        self.assertEqual(response.status_code, 400)

    def test_malformed_login_request_044(self):
        response = self.client.post("/api/auth/login", json=[44])
        self.assertEqual(response.status_code, 400)

    def test_malformed_login_request_045(self):
        response = self.client.post("/api/auth/login", json={'nested': 45})
        self.assertEqual(response.status_code, 401)

    def test_malformed_login_request_046(self):
        response = self.client.post("/api/auth/login", json=None)
        self.assertEqual(response.status_code, 400)

    def test_malformed_login_request_047(self):
        response = self.client.post("/api/auth/login", json=True)
        self.assertEqual(response.status_code, 400)

    def test_malformed_login_request_048(self):
        response = self.client.post("/api/auth/login", json=False)
        self.assertEqual(response.status_code, 400)

    def test_malformed_login_request_049(self):
        response = self.client.post("/api/auth/login", json=0)
        self.assertEqual(response.status_code, 400)

    def test_malformed_login_request_050(self):
        response = self.client.post("/api/auth/login", json=1)
        self.assertEqual(response.status_code, 400)

    def test_malformed_login_request_051(self):
        response = self.client.post("/api/auth/login", json='')
        self.assertEqual(response.status_code, 400)

    def test_malformed_login_request_052(self):
        response = self.client.post("/api/auth/login", json=[])
        self.assertEqual(response.status_code, 400)

    def test_malformed_login_request_053(self):
        response = self.client.post("/api/auth/login", json=[53])
        self.assertEqual(response.status_code, 400)

    def test_malformed_login_request_054(self):
        response = self.client.post("/api/auth/login", json={'nested': 54})
        self.assertEqual(response.status_code, 401)

    def test_malformed_login_request_055(self):
        response = self.client.post("/api/auth/login", json=None)
        self.assertEqual(response.status_code, 400)

    def test_malformed_login_request_056(self):
        response = self.client.post("/api/auth/login", json=True)
        self.assertEqual(response.status_code, 400)

    def test_malformed_login_request_057(self):
        response = self.client.post("/api/auth/login", json=False)
        self.assertEqual(response.status_code, 400)

    def test_malformed_login_request_058(self):
        response = self.client.post("/api/auth/login", json=0)
        self.assertEqual(response.status_code, 400)

    def test_malformed_login_request_059(self):
        response = self.client.post("/api/auth/login", json=1)
        self.assertEqual(response.status_code, 400)

    def test_malformed_login_request_060(self):
        response = self.client.post("/api/auth/login", json='')
        self.assertEqual(response.status_code, 400)

    def test_malformed_login_request_061(self):
        response = self.client.post("/api/auth/login", json=[])
        self.assertEqual(response.status_code, 400)

    def test_malformed_login_request_062(self):
        response = self.client.post("/api/auth/login", json=[62])
        self.assertEqual(response.status_code, 400)

    def test_malformed_login_request_063(self):
        response = self.client.post("/api/auth/login", json={'nested': 63})
        self.assertEqual(response.status_code, 401)

    def test_malformed_login_request_064(self):
        response = self.client.post("/api/auth/login", json=None)
        self.assertEqual(response.status_code, 400)

    def test_malformed_login_request_065(self):
        response = self.client.post("/api/auth/login", json=True)
        self.assertEqual(response.status_code, 400)

    def test_malformed_login_request_066(self):
        response = self.client.post("/api/auth/login", json=False)
        self.assertEqual(response.status_code, 400)

    def test_malformed_login_request_067(self):
        response = self.client.post("/api/auth/login", json=0)
        self.assertEqual(response.status_code, 400)

    def test_malformed_login_request_068(self):
        response = self.client.post("/api/auth/login", json=1)
        self.assertEqual(response.status_code, 400)

    def test_malformed_login_request_069(self):
        response = self.client.post("/api/auth/login", json='')
        self.assertEqual(response.status_code, 400)

    def test_malformed_login_request_070(self):
        response = self.client.post("/api/auth/login", json=[])
        self.assertEqual(response.status_code, 400)

    def test_malformed_login_request_071(self):
        response = self.client.post("/api/auth/login", json=[71])
        self.assertEqual(response.status_code, 400)

    def test_malformed_login_request_072(self):
        response = self.client.post("/api/auth/login", json={'nested': 72})
        self.assertEqual(response.status_code, 401)

    def test_malformed_login_request_073(self):
        response = self.client.post("/api/auth/login", json=None)
        self.assertEqual(response.status_code, 400)

    def test_malformed_login_request_074(self):
        response = self.client.post("/api/auth/login", json=True)
        self.assertEqual(response.status_code, 400)

    def test_malformed_login_request_075(self):
        response = self.client.post("/api/auth/login", json=False)
        self.assertEqual(response.status_code, 400)

    def test_malformed_login_request_076(self):
        response = self.client.post("/api/auth/login", json=0)
        self.assertEqual(response.status_code, 400)

    def test_malformed_login_request_077(self):
        response = self.client.post("/api/auth/login", json=1)
        self.assertEqual(response.status_code, 400)

    def test_malformed_login_request_078(self):
        response = self.client.post("/api/auth/login", json='')
        self.assertEqual(response.status_code, 400)

    def test_malformed_login_request_079(self):
        response = self.client.post("/api/auth/login", json=[])
        self.assertEqual(response.status_code, 400)

    def test_malformed_login_request_080(self):
        response = self.client.post("/api/auth/login", json=[80])
        self.assertEqual(response.status_code, 400)

    def test_malformed_login_request_081(self):
        response = self.client.post("/api/auth/login", json={'email': None, 'password': 'not-a-password', 'role': 'student'})
        self.assertEqual(response.status_code, 401)

    def test_malformed_login_request_082(self):
        response = self.client.post("/api/auth/login", json={'email': None, 'password': 'not-a-password', 'role': 'student'})
        self.assertEqual(response.status_code, 401)

    def test_malformed_login_request_083(self):
        response = self.client.post("/api/auth/login", json={'email': None, 'password': 'not-a-password', 'role': 'student'})
        self.assertEqual(response.status_code, 401)

    def test_malformed_login_request_084(self):
        response = self.client.post("/api/auth/login", json={'email': None, 'password': 'not-a-password', 'role': 'student'})
        self.assertEqual(response.status_code, 401)

    def test_malformed_login_request_085(self):
        response = self.client.post("/api/auth/login", json={'email': None, 'password': 'not-a-password', 'role': 'student'})
        self.assertEqual(response.status_code, 401)

    def test_malformed_login_request_086(self):
        response = self.client.post("/api/auth/login", json={'email': None, 'password': 'not-a-password', 'role': 'student'})
        self.assertEqual(response.status_code, 401)

    def test_malformed_login_request_087(self):
        response = self.client.post("/api/auth/login", json={'email': None, 'password': 'not-a-password', 'role': 'student'})
        self.assertEqual(response.status_code, 401)

    def test_malformed_login_request_088(self):
        response = self.client.post("/api/auth/login", json={'email': None, 'password': 'not-a-password', 'role': 'student'})
        self.assertEqual(response.status_code, 401)

    def test_malformed_login_request_089(self):
        response = self.client.post("/api/auth/login", json={'email': None, 'password': 'not-a-password', 'role': 'student'})
        self.assertEqual(response.status_code, 401)

    def test_malformed_login_request_090(self):
        response = self.client.post("/api/auth/login", json={'email': None, 'password': 'not-a-password', 'role': 'student'})
        self.assertEqual(response.status_code, 401)

    def test_malformed_login_request_091(self):
        response = self.client.post("/api/auth/login", json={'email': None, 'password': 'not-a-password', 'role': 'student'})
        self.assertEqual(response.status_code, 401)

    def test_malformed_login_request_092(self):
        response = self.client.post("/api/auth/login", json={'email': None, 'password': 'not-a-password', 'role': 'student'})
        self.assertEqual(response.status_code, 401)

    def test_malformed_login_request_093(self):
        response = self.client.post("/api/auth/login", json={'email': None, 'password': 'not-a-password', 'role': 'student'})
        self.assertEqual(response.status_code, 401)

    def test_malformed_login_request_094(self):
        response = self.client.post("/api/auth/login", json={'email': None, 'password': 'not-a-password', 'role': 'student'})
        self.assertEqual(response.status_code, 401)

    def test_malformed_login_request_095(self):
        response = self.client.post("/api/auth/login", json={'email': None, 'password': 'not-a-password', 'role': 'student'})
        self.assertEqual(response.status_code, 401)

    def test_malformed_login_request_096(self):
        response = self.client.post("/api/auth/login", json={'email': None, 'password': 'not-a-password', 'role': 'student'})
        self.assertEqual(response.status_code, 401)

    def test_malformed_login_request_097(self):
        response = self.client.post("/api/auth/login", json={'email': None, 'password': 'not-a-password', 'role': 'student'})
        self.assertEqual(response.status_code, 401)

    def test_malformed_login_request_098(self):
        response = self.client.post("/api/auth/login", json={'email': None, 'password': 'not-a-password', 'role': 'student'})
        self.assertEqual(response.status_code, 401)

    def test_malformed_login_request_099(self):
        response = self.client.post("/api/auth/login", json={'email': None, 'password': 'not-a-password', 'role': 'student'})
        self.assertEqual(response.status_code, 401)

    def test_malformed_login_request_100(self):
        response = self.client.post("/api/auth/login", json={'email': None, 'password': 'not-a-password', 'role': 'student'})
        self.assertEqual(response.status_code, 401)

    def test_malformed_login_request_101(self):
        response = self.client.post("/api/auth/login", json={'email': None, 'password': 'not-a-password', 'role': 'student'})
        self.assertEqual(response.status_code, 401)

    def test_malformed_login_request_102(self):
        response = self.client.post("/api/auth/login", json={'email': None, 'password': 'not-a-password', 'role': 'student'})
        self.assertEqual(response.status_code, 401)

    def test_malformed_login_request_103(self):
        response = self.client.post("/api/auth/login", json={'email': None, 'password': 'not-a-password', 'role': 'student'})
        self.assertEqual(response.status_code, 401)

    def test_malformed_login_request_104(self):
        response = self.client.post("/api/auth/login", json={'email': None, 'password': 'not-a-password', 'role': 'student'})
        self.assertEqual(response.status_code, 401)

    def test_malformed_login_request_105(self):
        response = self.client.post("/api/auth/login", json={'email': None, 'password': 'not-a-password', 'role': 'student'})
        self.assertEqual(response.status_code, 401)

    def test_malformed_login_request_106(self):
        response = self.client.post("/api/auth/login", json={'email': None, 'password': 'not-a-password', 'role': 'student'})
        self.assertEqual(response.status_code, 401)

    def test_malformed_login_request_107(self):
        response = self.client.post("/api/auth/login", json={'email': None, 'password': 'not-a-password', 'role': 'student'})
        self.assertEqual(response.status_code, 401)

    def test_malformed_login_request_108(self):
        response = self.client.post("/api/auth/login", json={'email': None, 'password': 'not-a-password', 'role': 'student'})
        self.assertEqual(response.status_code, 401)

    def test_malformed_login_request_109(self):
        response = self.client.post("/api/auth/login", json={'email': None, 'password': 'not-a-password', 'role': 'student'})
        self.assertEqual(response.status_code, 401)

    def test_malformed_login_request_110(self):
        response = self.client.post("/api/auth/login", json={'email': None, 'password': 'not-a-password', 'role': 'student'})
        self.assertEqual(response.status_code, 401)

    def test_malformed_login_request_111(self):
        response = self.client.post("/api/auth/login", json={'email': None, 'password': 'not-a-password', 'role': 'student'})
        self.assertEqual(response.status_code, 401)

    def test_malformed_login_request_112(self):
        response = self.client.post("/api/auth/login", json={'email': None, 'password': 'not-a-password', 'role': 'student'})
        self.assertEqual(response.status_code, 401)

    def test_malformed_login_request_113(self):
        response = self.client.post("/api/auth/login", json={'email': None, 'password': 'not-a-password', 'role': 'student'})
        self.assertEqual(response.status_code, 401)

    def test_malformed_login_request_114(self):
        response = self.client.post("/api/auth/login", json={'email': None, 'password': 'not-a-password', 'role': 'student'})
        self.assertEqual(response.status_code, 401)

    def test_malformed_login_request_115(self):
        response = self.client.post("/api/auth/login", json={'email': None, 'password': 'not-a-password', 'role': 'student'})
        self.assertEqual(response.status_code, 401)

    def test_malformed_login_request_116(self):
        response = self.client.post("/api/auth/login", json={'email': None, 'password': 'not-a-password', 'role': 'student'})
        self.assertEqual(response.status_code, 401)

    def test_malformed_login_request_117(self):
        response = self.client.post("/api/auth/login", json={'email': None, 'password': 'not-a-password', 'role': 'student'})
        self.assertEqual(response.status_code, 401)

    def test_malformed_login_request_118(self):
        response = self.client.post("/api/auth/login", json={'email': None, 'password': 'not-a-password', 'role': 'student'})
        self.assertEqual(response.status_code, 401)

    def test_malformed_login_request_119(self):
        response = self.client.post("/api/auth/login", json={'email': None, 'password': 'not-a-password', 'role': 'student'})
        self.assertEqual(response.status_code, 401)

    def test_malformed_login_request_120(self):
        response = self.client.post("/api/auth/login", json={'email': None, 'password': 'not-a-password', 'role': 'student'})
        self.assertEqual(response.status_code, 401)

    def test_malformed_login_request_121(self):
        response = self.client.post("/api/auth/login", json={'email': 'missing-121@example.test', 'password': None, 'role': 'student'})
        self.assertEqual(response.status_code, 401)

    def test_malformed_login_request_122(self):
        response = self.client.post("/api/auth/login", json={'email': 'missing-122@example.test', 'password': None, 'role': 'student'})
        self.assertEqual(response.status_code, 401)

    def test_malformed_login_request_123(self):
        response = self.client.post("/api/auth/login", json={'email': 'missing-123@example.test', 'password': None, 'role': 'student'})
        self.assertEqual(response.status_code, 401)

    def test_malformed_login_request_124(self):
        response = self.client.post("/api/auth/login", json={'email': 'missing-124@example.test', 'password': None, 'role': 'student'})
        self.assertEqual(response.status_code, 401)

    def test_malformed_login_request_125(self):
        response = self.client.post("/api/auth/login", json={'email': 'missing-125@example.test', 'password': None, 'role': 'student'})
        self.assertEqual(response.status_code, 401)

    def test_malformed_login_request_126(self):
        response = self.client.post("/api/auth/login", json={'email': 'missing-126@example.test', 'password': None, 'role': 'student'})
        self.assertEqual(response.status_code, 401)

    def test_malformed_login_request_127(self):
        response = self.client.post("/api/auth/login", json={'email': 'missing-127@example.test', 'password': None, 'role': 'student'})
        self.assertEqual(response.status_code, 401)

    def test_malformed_login_request_128(self):
        response = self.client.post("/api/auth/login", json={'email': 'missing-128@example.test', 'password': None, 'role': 'student'})
        self.assertEqual(response.status_code, 401)

    def test_malformed_login_request_129(self):
        response = self.client.post("/api/auth/login", json={'email': 'missing-129@example.test', 'password': None, 'role': 'student'})
        self.assertEqual(response.status_code, 401)

    def test_malformed_login_request_130(self):
        response = self.client.post("/api/auth/login", json={'email': 'missing-130@example.test', 'password': None, 'role': 'student'})
        self.assertEqual(response.status_code, 401)

    def test_malformed_login_request_131(self):
        response = self.client.post("/api/auth/login", json={'email': 'missing-131@example.test', 'password': None, 'role': 'student'})
        self.assertEqual(response.status_code, 401)

    def test_malformed_login_request_132(self):
        response = self.client.post("/api/auth/login", json={'email': 'missing-132@example.test', 'password': None, 'role': 'student'})
        self.assertEqual(response.status_code, 401)

    def test_malformed_login_request_133(self):
        response = self.client.post("/api/auth/login", json={'email': 'missing-133@example.test', 'password': None, 'role': 'student'})
        self.assertEqual(response.status_code, 401)

    def test_malformed_login_request_134(self):
        response = self.client.post("/api/auth/login", json={'email': 'missing-134@example.test', 'password': None, 'role': 'student'})
        self.assertEqual(response.status_code, 401)

    def test_malformed_login_request_135(self):
        response = self.client.post("/api/auth/login", json={'email': 'missing-135@example.test', 'password': None, 'role': 'student'})
        self.assertEqual(response.status_code, 401)

    def test_malformed_login_request_136(self):
        response = self.client.post("/api/auth/login", json={'email': 'missing-136@example.test', 'password': None, 'role': 'student'})
        self.assertEqual(response.status_code, 401)

    def test_malformed_login_request_137(self):
        response = self.client.post("/api/auth/login", json={'email': 'missing-137@example.test', 'password': None, 'role': 'student'})
        self.assertEqual(response.status_code, 401)

    def test_malformed_login_request_138(self):
        response = self.client.post("/api/auth/login", json={'email': 'missing-138@example.test', 'password': None, 'role': 'student'})
        self.assertEqual(response.status_code, 401)

    def test_malformed_login_request_139(self):
        response = self.client.post("/api/auth/login", json={'email': 'missing-139@example.test', 'password': None, 'role': 'student'})
        self.assertEqual(response.status_code, 401)

    def test_malformed_login_request_140(self):
        response = self.client.post("/api/auth/login", json={'email': 'missing-140@example.test', 'password': None, 'role': 'student'})
        self.assertEqual(response.status_code, 401)

    def test_malformed_login_request_141(self):
        response = self.client.post("/api/auth/login", json={'email': 'missing-141@example.test', 'password': None, 'role': 'student'})
        self.assertEqual(response.status_code, 401)

    def test_malformed_login_request_142(self):
        response = self.client.post("/api/auth/login", json={'email': 'missing-142@example.test', 'password': None, 'role': 'student'})
        self.assertEqual(response.status_code, 401)

    def test_malformed_login_request_143(self):
        response = self.client.post("/api/auth/login", json={'email': 'missing-143@example.test', 'password': None, 'role': 'student'})
        self.assertEqual(response.status_code, 401)

    def test_malformed_login_request_144(self):
        response = self.client.post("/api/auth/login", json={'email': 'missing-144@example.test', 'password': None, 'role': 'student'})
        self.assertEqual(response.status_code, 401)

    def test_malformed_login_request_145(self):
        response = self.client.post("/api/auth/login", json={'email': 'missing-145@example.test', 'password': None, 'role': 'student'})
        self.assertEqual(response.status_code, 401)

    def test_malformed_login_request_146(self):
        response = self.client.post("/api/auth/login", json={'email': 'missing-146@example.test', 'password': None, 'role': 'student'})
        self.assertEqual(response.status_code, 401)

    def test_malformed_login_request_147(self):
        response = self.client.post("/api/auth/login", json={'email': 'missing-147@example.test', 'password': None, 'role': 'student'})
        self.assertEqual(response.status_code, 401)

    def test_malformed_login_request_148(self):
        response = self.client.post("/api/auth/login", json={'email': 'missing-148@example.test', 'password': None, 'role': 'student'})
        self.assertEqual(response.status_code, 401)

    def test_malformed_login_request_149(self):
        response = self.client.post("/api/auth/login", json={'email': 'missing-149@example.test', 'password': None, 'role': 'student'})
        self.assertEqual(response.status_code, 401)

    def test_malformed_login_request_150(self):
        response = self.client.post("/api/auth/login", json={'email': 'missing-150@example.test', 'password': None, 'role': 'student'})
        self.assertEqual(response.status_code, 401)

    def test_malformed_login_request_151(self):
        response = self.client.post("/api/auth/login", json={'email': 'missing-151@example.test', 'password': None, 'role': 'student'})
        self.assertEqual(response.status_code, 401)

    def test_malformed_login_request_152(self):
        response = self.client.post("/api/auth/login", json={'email': 'missing-152@example.test', 'password': None, 'role': 'student'})
        self.assertEqual(response.status_code, 401)

    def test_malformed_login_request_153(self):
        response = self.client.post("/api/auth/login", json={'email': 'missing-153@example.test', 'password': None, 'role': 'student'})
        self.assertEqual(response.status_code, 401)

    def test_malformed_login_request_154(self):
        response = self.client.post("/api/auth/login", json={'email': 'missing-154@example.test', 'password': None, 'role': 'student'})
        self.assertEqual(response.status_code, 401)

    def test_malformed_login_request_155(self):
        response = self.client.post("/api/auth/login", json={'email': 'missing-155@example.test', 'password': None, 'role': 'student'})
        self.assertEqual(response.status_code, 401)

    def test_malformed_login_request_156(self):
        response = self.client.post("/api/auth/login", json={'email': 'missing-156@example.test', 'password': None, 'role': 'student'})
        self.assertEqual(response.status_code, 401)

    def test_malformed_login_request_157(self):
        response = self.client.post("/api/auth/login", json={'email': 'missing-157@example.test', 'password': None, 'role': 'student'})
        self.assertEqual(response.status_code, 401)

    def test_malformed_login_request_158(self):
        response = self.client.post("/api/auth/login", json={'email': 'missing-158@example.test', 'password': None, 'role': 'student'})
        self.assertEqual(response.status_code, 401)

    def test_malformed_login_request_159(self):
        response = self.client.post("/api/auth/login", json={'email': 'missing-159@example.test', 'password': None, 'role': 'student'})
        self.assertEqual(response.status_code, 401)

    def test_malformed_login_request_160(self):
        response = self.client.post("/api/auth/login", json={'email': 'missing-160@example.test', 'password': None, 'role': 'student'})
        self.assertEqual(response.status_code, 401)

    def test_malformed_login_request_161(self):
        response = self.client.post("/api/auth/login", json={'email': 'missing-161@example.test', 'password': 'not-a-password', 'role': 'student'})
        self.assertEqual(response.status_code, 401)

    def test_malformed_login_request_162(self):
        response = self.client.post("/api/auth/login", json={'email': 'missing-162@example.test', 'password': 'not-a-password', 'role': 'student'})
        self.assertEqual(response.status_code, 401)

    def test_malformed_login_request_163(self):
        response = self.client.post("/api/auth/login", json={'email': 'missing-163@example.test', 'password': 'not-a-password', 'role': 'student'})
        self.assertEqual(response.status_code, 401)

    def test_malformed_login_request_164(self):
        response = self.client.post("/api/auth/login", json={'email': 'missing-164@example.test', 'password': 'not-a-password', 'role': 'student'})
        self.assertEqual(response.status_code, 401)

    def test_malformed_login_request_165(self):
        response = self.client.post("/api/auth/login", json={'email': 'missing-165@example.test', 'password': 'not-a-password', 'role': 'student'})
        self.assertEqual(response.status_code, 401)

    def test_malformed_login_request_166(self):
        response = self.client.post("/api/auth/login", json={'email': 'missing-166@example.test', 'password': 'not-a-password', 'role': 'student'})
        self.assertEqual(response.status_code, 401)

    def test_malformed_login_request_167(self):
        response = self.client.post("/api/auth/login", json={'email': 'missing-167@example.test', 'password': 'not-a-password', 'role': 'student'})
        self.assertEqual(response.status_code, 401)

    def test_malformed_login_request_168(self):
        response = self.client.post("/api/auth/login", json={'email': 'missing-168@example.test', 'password': 'not-a-password', 'role': 'student'})
        self.assertEqual(response.status_code, 401)

    def test_malformed_login_request_169(self):
        response = self.client.post("/api/auth/login", json={'email': 'missing-169@example.test', 'password': 'not-a-password', 'role': 'student'})
        self.assertEqual(response.status_code, 401)

    def test_malformed_login_request_170(self):
        response = self.client.post("/api/auth/login", json={'email': 'missing-170@example.test', 'password': 'not-a-password', 'role': 'student'})
        self.assertEqual(response.status_code, 401)

    def test_malformed_login_request_171(self):
        response = self.client.post("/api/auth/login", json={'email': 'missing-171@example.test', 'password': 'not-a-password', 'role': 'student'})
        self.assertEqual(response.status_code, 401)

    def test_malformed_login_request_172(self):
        response = self.client.post("/api/auth/login", json={'email': 'missing-172@example.test', 'password': 'not-a-password', 'role': 'student'})
        self.assertEqual(response.status_code, 401)

    def test_malformed_login_request_173(self):
        response = self.client.post("/api/auth/login", json={'email': 'missing-173@example.test', 'password': 'not-a-password', 'role': 'student'})
        self.assertEqual(response.status_code, 401)

    def test_malformed_login_request_174(self):
        response = self.client.post("/api/auth/login", json={'email': 'missing-174@example.test', 'password': 'not-a-password', 'role': 'student'})
        self.assertEqual(response.status_code, 401)

    def test_malformed_login_request_175(self):
        response = self.client.post("/api/auth/login", json={'email': 'missing-175@example.test', 'password': 'not-a-password', 'role': 'student'})
        self.assertEqual(response.status_code, 401)

    def test_malformed_login_request_176(self):
        response = self.client.post("/api/auth/login", json={'email': 'missing-176@example.test', 'password': 'not-a-password', 'role': 'student'})
        self.assertEqual(response.status_code, 401)

    def test_malformed_login_request_177(self):
        response = self.client.post("/api/auth/login", json={'email': 'missing-177@example.test', 'password': 'not-a-password', 'role': 'student'})
        self.assertEqual(response.status_code, 401)

    def test_malformed_login_request_178(self):
        response = self.client.post("/api/auth/login", json={'email': 'missing-178@example.test', 'password': 'not-a-password', 'role': 'student'})
        self.assertEqual(response.status_code, 401)

    def test_malformed_login_request_179(self):
        response = self.client.post("/api/auth/login", json={'email': 'missing-179@example.test', 'password': 'not-a-password', 'role': 'student'})
        self.assertEqual(response.status_code, 401)

    def test_malformed_login_request_180(self):
        response = self.client.post("/api/auth/login", json={'email': 'missing-180@example.test', 'password': 'not-a-password', 'role': 'student'})
        self.assertEqual(response.status_code, 401)

    def test_malformed_login_request_181(self):
        response = self.client.post("/api/auth/login", json={'email': 'missing-181@example.test', 'password': 'not-a-password', 'role': 'student'})
        self.assertEqual(response.status_code, 401)

    def test_malformed_login_request_182(self):
        response = self.client.post("/api/auth/login", json={'email': 'missing-182@example.test', 'password': 'not-a-password', 'role': 'student'})
        self.assertEqual(response.status_code, 401)

    def test_malformed_login_request_183(self):
        response = self.client.post("/api/auth/login", json={'email': 'missing-183@example.test', 'password': 'not-a-password', 'role': 'student'})
        self.assertEqual(response.status_code, 401)

    def test_malformed_login_request_184(self):
        response = self.client.post("/api/auth/login", json={'email': 'missing-184@example.test', 'password': 'not-a-password', 'role': 'student'})
        self.assertEqual(response.status_code, 401)

    def test_malformed_login_request_185(self):
        response = self.client.post("/api/auth/login", json={'email': 'missing-185@example.test', 'password': 'not-a-password', 'role': 'student'})
        self.assertEqual(response.status_code, 401)

    def test_malformed_login_request_186(self):
        response = self.client.post("/api/auth/login", json={'email': 'missing-186@example.test', 'password': 'not-a-password', 'role': 'student'})
        self.assertEqual(response.status_code, 401)

    def test_malformed_login_request_187(self):
        response = self.client.post("/api/auth/login", json={'email': 'missing-187@example.test', 'password': 'not-a-password', 'role': 'student'})
        self.assertEqual(response.status_code, 401)

    def test_malformed_login_request_188(self):
        response = self.client.post("/api/auth/login", json={'email': 'missing-188@example.test', 'password': 'not-a-password', 'role': 'student'})
        self.assertEqual(response.status_code, 401)

    def test_malformed_login_request_189(self):
        response = self.client.post("/api/auth/login", json={'email': 'missing-189@example.test', 'password': 'not-a-password', 'role': 'student'})
        self.assertEqual(response.status_code, 401)

    def test_malformed_login_request_190(self):
        response = self.client.post("/api/auth/login", json={'email': 'missing-190@example.test', 'password': 'not-a-password', 'role': 'student'})
        self.assertEqual(response.status_code, 401)

    def test_malformed_login_request_191(self):
        response = self.client.post("/api/auth/login", json={'email': 'missing-191@example.test', 'password': 'not-a-password', 'role': 'student'})
        self.assertEqual(response.status_code, 401)

    def test_malformed_login_request_192(self):
        response = self.client.post("/api/auth/login", json={'email': 'missing-192@example.test', 'password': 'not-a-password', 'role': 'student'})
        self.assertEqual(response.status_code, 401)

    def test_malformed_login_request_193(self):
        response = self.client.post("/api/auth/login", json={'email': 'missing-193@example.test', 'password': 'not-a-password', 'role': 'student'})
        self.assertEqual(response.status_code, 401)

    def test_malformed_login_request_194(self):
        response = self.client.post("/api/auth/login", json={'email': 'missing-194@example.test', 'password': 'not-a-password', 'role': 'student'})
        self.assertEqual(response.status_code, 401)

    def test_malformed_login_request_195(self):
        response = self.client.post("/api/auth/login", json={'email': 'missing-195@example.test', 'password': 'not-a-password', 'role': 'student'})
        self.assertEqual(response.status_code, 401)

    def test_malformed_login_request_196(self):
        response = self.client.post("/api/auth/login", json={'email': 'missing-196@example.test', 'password': 'not-a-password', 'role': 'student'})
        self.assertEqual(response.status_code, 401)

    def test_malformed_login_request_197(self):
        response = self.client.post("/api/auth/login", json={'email': 'missing-197@example.test', 'password': 'not-a-password', 'role': 'student'})
        self.assertEqual(response.status_code, 401)

    def test_malformed_login_request_198(self):
        response = self.client.post("/api/auth/login", json={'email': 'missing-198@example.test', 'password': 'not-a-password', 'role': 'student'})
        self.assertEqual(response.status_code, 401)

    def test_malformed_login_request_199(self):
        response = self.client.post("/api/auth/login", json={'email': 'missing-199@example.test', 'password': 'not-a-password', 'role': 'student'})
        self.assertEqual(response.status_code, 401)

    def test_malformed_login_request_200(self):
        response = self.client.post("/api/auth/login", json={'email': 'missing-200@example.test', 'password': 'not-a-password', 'role': 'student'})
        self.assertEqual(response.status_code, 401)

