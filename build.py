"""Assemble index.html (un seul fichier autonome) à partir de src/.
Usage : python build.py
"""
from pathlib import Path
S = Path(__file__).parent / "src"
t = (S / "template.html").read_text(encoding="utf-8")
x = (S / "vendor" / "xlsx.mini.min.js").read_text(encoding="utf-8")
p = (S / "parser.js").read_text(encoding="utf-8")
d = (S / "demo-data.json").read_text(encoding="utf-8").replace("<", "\\u003c")
out = t.replace("/*__XLSX__*/", x).replace("/*__PARSER__*/", p).replace("__DEFAULT__", d)
(Path(__file__).parent / "index.html").write_text(out, encoding="utf-8")
print("index.html généré")
