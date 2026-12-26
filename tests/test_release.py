"""Run with python -m unittest discover -s tests from the template root."""
from pathlib import Path
from tempfile import TemporaryDirectory
import json
import sys
import unittest

import update

sys.path.insert(0,str(update.ROOT/"my-blog-manager"))
from cms_core.api import mobile_sync as sync


class Upgrade(unittest.TestCase):
    def setUp(self):
        temp = TemporaryDirectory()
        self.addCleanup(temp.cleanup)
        self.site,self.release = [Path(temp.name)/v for v in ("v1.0.0","v1.1.0")]
        for folder in (self.site,self.release):
            file = folder/"XHBlogs/app/page.tsx"
            file.parent.mkdir(parents=True)
            file.write_text(folder.name)
            (folder/update.MANIFEST).write_text(json.dumps(dict(project=update.PROJECT,
                version=folder.name,files={"XHBlogs/app/page.tsx":update.digest(file)})))

    def test_safe_upgrade(self):
        config = self.site/"XHBlogs/siteConfig.ts"
        config.write_text("keep")
        update.apply(self.site,self.release,lambda root:None)
        self.assertEqual(config.read_text(),"keep")
        self.assertIsNone(update.apply(self.site,self.release,self.fail))

    def test_rollback_and_conflict(self):
        file = self.site/"XHBlogs/app/page.tsx"
        with self.assertRaises(RuntimeError):
            update.apply(self.site,self.release,lambda root:(_ for _ in ()).throw(RuntimeError()))
        self.assertEqual(file.read_text(),"v1.0.0")
        file.write_text("my change")
        with self.assertRaises(ValueError):
            update.apply(self.site,self.release,self.fail)
        self.assertEqual(file.read_text(),"my change")

    def test_excluded(self):
        for name in ("XHBlogs/app/about/about.md","XHBlogs/siteConfig.ts","XHBlogs/data/petSelection.json",
                     "my-blog-manager/manager_data/drafts/secret.json","../update.py","XHBlogs/app/../../bad.ts"):
            self.assertFalse(update.managed(name))

    def test_visibility(self):
        for field in ("hidden: true","draft: true","published: false","private: true"):
            self.assertFalse(sync.public_document(("---\n"+field+"\n---\nsecret").encode()))
        self.assertTrue(sync.public_document(b"---\ntitle: Hi\n---\nHello"))

    def test_conflict(self):
        self.assertFalse(sync.choose(b"v1",b"v1",b"v2",b"v1",b"v3")[0])
        self.assertTrue(sync.choose(b"v1",b"v1",b"v1",b"v1",b"v3")[0])
