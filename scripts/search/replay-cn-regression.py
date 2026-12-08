"""Compatibility entry point; ranking and guards use the repository's TypeScript UI code."""
import os
import pathlib
import sys

script = pathlib.Path(__file__).with_suffix('.ts').resolve()
os.execvp('bun', ['bun', str(script), *sys.argv[1:]])
