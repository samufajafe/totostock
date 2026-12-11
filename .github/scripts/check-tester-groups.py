#!/usr/bin/env python3
"""Valida que los alias de grupo pedidos existan en Firebase App Distribution.

Uso: check-tester-groups.py <groups.json> <alias1[,alias2,...]>

groups.json es la salida de `firebase appdistribution:groups:list --json`
(admite {"result": {"groups": [...]}} o {"groups": [...]} directos, y texto
previo al primer '{' por si el CLI mezclara logs en stdout).

Sin este chequeo, un alias inexistente hace que POST .../releases/<id>:distribute
devuelva 404 "Requested entity was not found." DESPUÉS de subir el APK, dejando
una release sin distribuir y el workflow en rojo con un error críptico. Aquí el
fallo ocurre antes de subir, y el log lista los alias que sí existen.
"""

import json
import sys


def load_groups(path: str) -> list:
    raw = open(path, encoding="utf-8").read()
    start = raw.find("{")
    if start < 0:
        raise ValueError("la salida de groups:list no contiene JSON")
    data = json.loads(raw[start:])
    groups = data.get("groups") or (data.get("result") or {}).get("groups") or []
    return groups


def main() -> int:
    if len(sys.argv) != 3:
        print("::error::Uso: check-tester-groups.py <groups.json> <alias[,alias...]>")
        return 2

    try:
        groups = load_groups(sys.argv[1])
    except Exception as exc:  # JSON ilegible = no podemos validar; fallar claro
        print(f"::error::No se pudo interpretar la salida de 'appdistribution:groups:list': {exc}")
        return 2

    aliases = [g["name"].rsplit("/", 1)[-1] for g in groups if g.get("name")]
    wanted = [a.strip() for a in sys.argv[2].split(",") if a.strip()]
    missing = [a for a in wanted if a not in aliases]

    print("Grupos en Firebase App Distribution: " + (", ".join(aliases) or "(ninguno)"))
    if missing:
        print(
            "::error::Grupo(s) inexistente(s) en Firebase App Distribution: "
            + ", ".join(missing)
        )
        print(
            "Crea el grupo en Firebase Console > App Distribution > Testers con ese "
            "ALIAS exacto (minúsculas, sin espacios; el Display Name puede ser otro), "
            "o corrige la variable FIREBASE_TESTER_GROUP con un alias de la lista "
            "anterior, o déjala vacía para subir la release sin distribuir."
        )
        return 1

    print("Grupo(s) OK: " + ", ".join(wanted))
    return 0


if __name__ == "__main__":
    sys.exit(main())
