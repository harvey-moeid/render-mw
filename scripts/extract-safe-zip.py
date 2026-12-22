#!/usr/bin/env python3
"""Safely extract a user-supplied composition ZIP into a fresh directory."""
from __future__ import annotations
import os
import shutil
import stat
import sys
import zipfile
from pathlib import Path, PurePosixPath

MAX_FILES = 10_000
MAX_UNCOMPRESSED = 2 * 1024 * 1024 * 1024  # 2 GiB
MAX_SINGLE_FILE = 1024 * 1024 * 1024       # 1 GiB


def fail(message: str) -> None:
    raise SystemExit(f"Unsafe or invalid ZIP: {message}")


def main() -> None:
    if len(sys.argv) != 3:
        fail("usage: extract-safe-zip.py ARCHIVE DESTINATION")
    archive = Path(sys.argv[1]).resolve()
    destination = Path(sys.argv[2]).resolve()
    if not archive.is_file():
        fail("archive does not exist")
    if destination.exists():
        shutil.rmtree(destination)
    destination.mkdir(parents=True)

    try:
        with zipfile.ZipFile(archive) as zf:
            entries = zf.infolist()
            if not entries:
                fail("archive is empty")
            if len(entries) > MAX_FILES:
                fail(f"too many entries (maximum {MAX_FILES})")
            total_size = sum(info.file_size for info in entries)
            if total_size > MAX_UNCOMPRESSED:
                fail("uncompressed archive exceeds 2 GiB")

            for info in entries:
                raw_name = info.filename.replace("\\", "/")
                path = PurePosixPath(raw_name)
                mode = (info.external_attr >> 16) & 0xFFFF
                if path.is_absolute() or not path.parts or any(part in ("", ".", "..") for part in path.parts):
                    fail(f"unsafe path: {info.filename!r}")
                if path.parts[0].endswith(":") or "\x00" in raw_name:
                    fail(f"unsafe path: {info.filename!r}")
                if stat.S_ISLNK(mode):
                    fail(f"symbolic links are not allowed: {info.filename!r}")
                if info.flag_bits & 0x1:
                    fail("encrypted ZIP entries are not supported")
                if info.file_size > MAX_SINGLE_FILE:
                    fail(f"file is too large: {info.filename!r}")

                target = (destination / Path(*path.parts)).resolve()
                if destination != target and destination not in target.parents:
                    fail(f"path escapes destination: {info.filename!r}")
                if info.is_dir():
                    target.mkdir(parents=True, exist_ok=True)
                    continue
                target.parent.mkdir(parents=True, exist_ok=True)
                with zf.open(info, "r") as source, target.open("wb") as output:
                    shutil.copyfileobj(source, output, length=1024 * 1024)
        print(f"Extracted {len(entries)} entries safely to {destination}")
    except zipfile.BadZipFile:
        fail("file is not a valid ZIP archive")


if __name__ == "__main__":
    main()
