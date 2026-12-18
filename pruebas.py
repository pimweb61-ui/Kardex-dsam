"""Comprueba la generación sin datos reales, sin red y sin tocar la carpeta de publicación."""
import json
from pathlib import Path
import shutil
import subprocess
import sys
import tempfile

ROOT = Path(__file__).resolve().parent

def prueba():
    with tempfile.TemporaryDirectory(prefix="kardex-prueba-") as temp:
        destino = Path(temp)
        for nombre in ("web", "firebase"):
            shutil.copytree(ROOT / nombre, destino / nombre,
                ignore=shutil.ignore_patterns("*.private.*", "public", "verificar-pwa",
                                              "firestore.rules", ".firebase", "*.log", "__pycache__"))
        carpeta = destino / "firebase"
        config = {
            "firebase": {
                "VITE_FIREBASE_PROJECT_ID": "kardex-dsam-web",
                "VITE_FIREBASE_API_KEY": "clave-ficticia",
                "VITE_FIREBASE_AUTH_DOMAIN": "prueba.invalid",
                "VITE_FIREBASE_APP_ID": "app-ficticia",
                "VITE_FIREBASE_STORAGE_BUCKET": "prueba.invalid",
                "VITE_FIREBASE_MESSAGING_SENDER_ID": "prueba"
            },
            "catalogo": [{"id": 1, "name": "Material de prueba", "und": 20,
                          "category": "Material Editorial / Impreso"}],
            "equipo": [{"nombre": f"Usuario {i}", "dni": f"{i:08}",
                        "correo": f"demo{i}@example.invalid"} for i in range(4)],
            "indices": {"renzo": 0, "mario": 1, "marco": 2},
            "ids": {"renzo": "titular-demo", "mario": "editor-a", "marco": "editor-b"}
        }
        (carpeta / "datos.private.json").write_text(json.dumps(config), encoding="utf8")
        subprocess.run([sys.executable, "preparar.py"], cwd=carpeta, check=True)
        subprocess.run(["node", "verificar.cjs"], cwd=carpeta, check=True)

if __name__ == "__main__":
    prueba()
