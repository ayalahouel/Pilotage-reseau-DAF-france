"""Assemble index.html (un seul fichier autonome) à partir des fichiers sources.
Usage : python build.py
"""
from pathlib import Path
D = Path(__file__).parent
t = (D / "template.html").read_text(encoding="utf-8")
x = (D / "xlsx.mini.min.js").read_text(encoding="utf-8")
p = (D / "parser.js").read_text(encoding="utf-8")
d = (D / "demo-data.json").read_text(encoding="utf-8").replace("<", "\\u003c")
out = t.replace("/*__XLSX__*/", x).replace("/*__PARSER__*/", p).replace("__DEFAULT__", d)
(D / "index.html").write_text(out, encoding="utf-8")
print("index.html généré")
