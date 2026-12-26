"""Atomic replacement for individual desktop CMS files."""
import json
from pathlib import Path
import os
import tempfile
import time


def write_bytes(path: Path, content: bytes):
    path.parent.mkdir(parents=True, exist_ok=True)
    descriptor, name = tempfile.mkstemp(dir=path.parent, prefix=".cms-", suffix=".tmp")
    temporary = Path(name)
    try:
        with os.fdopen(descriptor, 'wb') as stream:
            stream.write(content)
        # Windows can briefly lock either side of a replace. Never remove the original first.
        for delay in (0.025, 0.05, 0.1, 0.2, None):
            try:
                os.replace(temporary, path)
                return
            except PermissionError:
                if delay is None:
                    raise
                time.sleep(delay)
    finally:
        temporary.unlink(missing_ok=True)


def save_json(path: Path, data):
    text = json.dumps(data, ensure_ascii=False, indent=2, allow_nan=False)
    write_bytes(path, (text + "\n").encode("utf-8"))
