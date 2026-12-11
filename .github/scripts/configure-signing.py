#!/usr/bin/env python3
"""Configura la firma release en android/app/build.gradle generado por Expo prebuild.

Inserta un bloque signingConfigs.release que lee las contraseñas desde variables
de entorno (KEYSTORE_PASSWORD / KEY_PASSWORD) definidas como secrets en GitHub,
y hace que buildType release use esa firma en vez de la debug por defecto.
Idempotente: si ya se aplicó, no duplica bloques.
"""
import pathlib
import sys

path = pathlib.Path("android/app/build.gradle")
text = path.read_text()

if "signingConfigs.release" in text or "release {" in text and "storeFile file('release.jks')" in text:
    print("La firma release ya está configurada; nada que hacer.")
    sys.exit(0)

release_block = """
        release {
            storeFile file('release.jks')
            storePassword System.getenv("KEYSTORE_PASSWORD")
            keyAlias System.getenv("KEY_ALIAS")
            keyPassword System.getenv("KEY_PASSWORD")
        }"""

anchor = "    signingConfigs {\n"
if anchor not in text:
    sys.exit("ERROR: no se encontró el bloque signingConfigs en android/app/build.gradle")
text = text.replace(anchor, anchor + release_block + "\n", 1)

# La segunda aparición de "signingConfig signingConfigs.debug" es la de release
# (la primera es la del buildType debug). Reemplazamos solo esa segunda.
needle = "signingConfig signingConfigs.debug"
first = text.find(needle)
second = text.find(needle, first + len(needle)) if first != -1 else -1
if second == -1:
    sys.exit("ERROR: no se encontró signingConfig en el buildType release")
text = text[:second] + "signingConfig signingConfigs.release" + text[second + len(needle):]

path.write_text(text)
print("Firma release configurada desde variables de entorno.")
