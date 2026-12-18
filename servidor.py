"""Abre el Kardex solo en esta computadora."""
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
import webbrowser


class LocalApp(SimpleHTTPRequestHandler):
    extensions_map = {**SimpleHTTPRequestHandler.extensions_map,
                      ".webmanifest": "application/manifest+json",
                      ".js": "text/javascript", ".css": "text/css"}

    def end_headers(self):
        self.send_header("Cache-Control", "no-cache")
        super().end_headers()

    def list_directory(self, path):
        self.send_error(404)


def main():
    root = Path(__file__).resolve().parent / "web"
    handler = partial(LocalApp, directory=str(root))
    try:
        server = ThreadingHTTPServer(("127.0.0.1", 8176), handler)
    except OSError:
        print("Puerto 8176 ocupado. Comprueba si ya tienes abierta la prueba local.")
        return 1
    with server:
        address = "http://localhost:8176/"
        print("Kardex DSAM - prueba local")
        print(address)
        print("Manten abierta esta ventana. Para detener el servidor pulsa Ctrl+C.")
        webbrowser.open(address)
        try:
            server.serve_forever()
        except KeyboardInterrupt:
            pass
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
