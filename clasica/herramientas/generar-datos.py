"""Convierte el volcado público de Open Opus (https://api.openopus.org/work/dump.json, CC0)
en el archivo compacto que usa la app.  Uso: python3 generar-datos.py dump.json ../obras.json

Compositor: [apellido, nombre completo, época, año nacimiento, año muerte, popularidad, obras]
Obra:       [título, subtítulo, otros nombres, género, popularidad]   (popularidad: 0 a 3)
"""
import json
import sys


def year(date):
    return int(date[:4]) if date else None


def rank(item):
    return 2 * (item["popular"] == "1") + (item["recommended"] == "1")


def main(source, target):
    with open(source, encoding="utf-8") as f:
        composers = json.load(f)["composers"]
    out = []
    for c in composers:
        seen, works = set(), []
        for w in c["works"]:
            title = " ".join(w["title"].split())
            if not title or title.lower() in seen:
                continue
            seen.add(title.lower())
            works.append([title, (w["subtitle"] or "").strip(), (w["searchterms"] or "").strip(), w["genre"][0], rank(w)])
        out.append([c["name"], c["complete_name"], c["epoch"], year(c["birth"]), year(c["death"]), rank(c), works])
    with open(target, "w", encoding="utf-8") as f:
        json.dump(out, f, ensure_ascii=False, separators=(",", ":"))
    print(len(out), "compositores,", sum(len(c[6]) for c in out), "obras")


main(*sys.argv[1:3])
