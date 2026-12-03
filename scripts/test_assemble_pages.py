#!/usr/bin/env python3
import contextlib
import importlib.util
import io
import tempfile
import unittest
from pathlib import Path

spec = importlib.util.spec_from_file_location('assemble_pages', Path(__file__).with_name('assemble-pages.py'))
pages = importlib.util.module_from_spec(spec)
spec.loader.exec_module(pages)


class AssemblePagesTest(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory(dir='/tmp')
        self.addCleanup(self.temp.cleanup)
        self.root = Path(self.temp.name)
        self.master = self.root / 'master'
        self.master.mkdir()
        (self.master / 'index.html').write_text('master')
        self.storage = self.root / 'storage'
        self.storage.mkdir()
        self.output = self.root / '_site'
        self.prs = [{'number': 1, 'created_at': '2026-01-01'}, {'number': 2, 'created_at': '2026-02-01'}]
        for number in [1, 2, 3]:
            folder = self.storage / f'pr-preview/pr-{number}'
            folder.mkdir(parents=True)
            (folder / 'index.html').write_text('preview')

    def assemble(self, budget=100):
        with contextlib.redirect_stdout(io.StringIO()) as output:
            pages.assemble(self.master, self.storage, self.prs, self.output, budget)
        return output.getvalue()

    def test_only_open_prs_included(self):
        self.assemble()
        self.assertTrue((self.output / 'pr-preview/pr-1/index.html').exists())
        self.assertFalse((self.output / 'pr-preview/pr-3').exists())
        self.assertTrue((self.output / '.nojekyll').exists())

    def test_oldest_dropped_first(self):
        report = self.assemble(13)
        self.assertIn('Omitting oldest open PR #1', report)
        self.assertFalse((self.output / 'pr-preview/pr-1').exists())
        self.assertTrue((self.output / 'pr-preview/pr-2/index.html').exists())
        self.assertEqual(pages.size(self.output), 13)

    def test_master_over_budget_fails_without_output(self):
        with self.assertRaises(ValueError):
            self.assemble(5)
        self.assertFalse(self.output.exists())

    def test_existing_output_preserved(self):
        self.output.mkdir()
        with self.assertRaises(ValueError):
            self.assemble()
        self.assertTrue(self.output.exists())

    def test_source_maps_removed(self):
        (self.master / 'bundle.js.map').write_text('{}')
        (self.storage / 'pr-preview/pr-1/bundle.js.map').write_text('{}')
        self.assemble()
        self.assertEqual(list(self.output.rglob('*.map')), [])

    def test_source_maps_do_not_count_against_budget(self):
        # master 6 + pr-1 7 + pr-2 7 = 20 bytes published; maps are deleted before publishing.
        (self.storage / 'pr-preview/pr-1/bundle.js.map').write_text('x' * 90)
        self.assemble(budget=20)
        self.assertTrue((self.output / 'pr-preview/pr-1/index.html').exists())
        self.assertTrue((self.output / 'pr-preview/pr-2/index.html').exists())

    def test_symlink_preview_skipped_not_fatal(self):
        (self.storage / 'pr-preview/pr-1/link').symlink_to(self.master / 'index.html')
        self.assemble()
        self.assertTrue((self.output / 'index.html').is_file())
        self.assertFalse((self.output / 'pr-preview/pr-1').exists())

    def test_symlink_in_master_rejected(self):
        (self.master / 'link').symlink_to(self.master / 'index.html')
        with self.assertRaises(ValueError):
            self.assemble()
        self.assertFalse(self.output.exists())

    def test_missing_preview_skipped(self):
        (self.storage / 'pr-preview/pr-1/index.html').unlink()
        report = self.assemble()
        self.assertIn('Incomplete preview #1', report)
        self.assertFalse((self.output / 'pr-preview/pr-1').exists())

    def test_no_open_prs_publishes_only_master(self):
        self.prs = []
        self.assemble()
        self.assertFalse((self.output / 'pr-preview').exists())
        self.assertEqual(pages.size(self.output), 6)

    def test_all_previews_can_be_dropped(self):
        self.assemble(6)
        self.assertFalse((self.output / 'pr-preview').exists())
        self.assertEqual(pages.size(self.output), 6)

    def test_missing_storage_is_safe_with_no_open_prs(self):
        self.prs = []
        self.storage = self.root / 'missing'
        self.assemble()
        self.assertEqual(pages.size(self.output), 6)

    def test_sparse_paths_are_exact(self):
        self.assertEqual(pages.preview_paths(self.prs), ['pr-preview/pr-1', 'pr-preview/pr-2'])


if __name__ == '__main__':
    unittest.main()
