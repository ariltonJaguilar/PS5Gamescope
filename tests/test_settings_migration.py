import importlib.util
import json
import logging
import sys
import tempfile
import types
import unittest
from pathlib import Path
from unittest.mock import patch


class PluginStorageTest(unittest.IsolatedAsyncioTestCase):
    async def asyncSetUp(self):
        temp = tempfile.TemporaryDirectory()
        self.addCleanup(temp.cleanup)
        root = Path(temp.name)
        self.legacy_settings = root / "settings" / "DeckHomeThemes" / "settings.json"
        self.settings = root / "settings" / "PS5Gamescope" / "settings.json"
        self.legacy_wallpapers = root / "data" / "DeckHomeThemes" / "wallpapers"
        self.wallpapers = root / "data" / "PS5Gamescope" / "wallpapers"
        fake_decky = types.SimpleNamespace(
            DECKY_PLUGIN_SETTINGS_DIR=str(self.settings.parent),
            DECKY_PLUGIN_RUNTIME_DIR=str(self.wallpapers.parent),
            DECKY_PLUGIN_DIR=str(Path(__file__).resolve().parents[1]),
            DECKY_HOME=str(root),
            logger=logging.getLogger(__name__),
        )
        spec = importlib.util.spec_from_file_location("ps5gamescope_backend", Path(fake_decky.DECKY_PLUGIN_DIR) / "main.py")
        self.backend = importlib.util.module_from_spec(spec)
        with patch.dict(sys.modules, {"decky": fake_decky}):
            spec.loader.exec_module(self.backend)
        self.plugin = self.backend.Plugin()

    async def test_settings_ignore_legacy_and_survive_reinstallation(self):
        old = {"enabled": False, "sfxVolume": 35}
        self.legacy_settings.parent.mkdir(parents=True)
        self.legacy_settings.write_text(json.dumps(old))
        self.assertEqual(await self.plugin.get_settings(), {})
        self.assertFalse(self.settings.exists())
        current = {"enabled": True, "sfxVolume": 65}
        self.assertTrue(await self.plugin.set_settings(current))
        await self.plugin._uninstall()
        self.assertEqual(await self.backend.Plugin().get_settings(), current)
        self.assertEqual(json.loads(self.legacy_settings.read_text()), old)

    async def test_wallpapers_are_loaded_from_plugin_directory_only(self):
        self.legacy_wallpapers.mkdir(parents=True)
        (self.legacy_wallpapers / "legacy.png").write_bytes(b"old")
        await self.plugin._main()
        (self.wallpapers / "wall.png").write_bytes(b"test")
        self.assertEqual((await self.plugin.list_wallpapers())["files"], ["wall.png"])
        self.assertIsNone(await self.plugin.get_wallpaper("legacy.png"))
        self.assertEqual(await self.plugin.get_wallpaper("wall.png"), "data:image/png;base64,dGVzdA==")
        self.assertIsNone(await self.plugin.get_wallpaper("../wall.png"))

    async def test_fresh_install_finds_bundled_ps5_audio(self):
        self.assertEqual(await self.plugin.get_settings(), {})
        packs = await self.plugin.list_sound_packs()
        self.assertTrue(any("ps5-focus.wav" in pack["files"] for pack in packs))
        self.assertTrue(any("menu_music.ogg" in pack["files"] for pack in packs))
        self.assertIsNotNone(self.backend._sound_file("PS5Gamescope Focus", "ps5-focus.wav"))
        self.assertIsNone(self.backend._sound_file("../sounds", "ps5-focus.wav"))
