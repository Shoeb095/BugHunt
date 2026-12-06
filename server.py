"""
Custom HTTP server with correct MIME types for ES modules.
Run: python server.py
Then open http://localhost:8000
"""
import http.server
import socketserver
import mimetypes
import os
import sys

PORT = 8000

# Force correct MIME types (Windows registry can override these)
mimetypes.add_type('application/javascript', '.js')
mimetypes.add_type('application/javascript', '.mjs')
mimetypes.add_type('text/css', '.css')
mimetypes.add_type('text/html', '.html')
mimetypes.add_type('application/json', '.json')
mimetypes.add_type('image/svg+xml', '.svg')

class CORSHandler(http.server.SimpleHTTPRequestHandler):
    """HTTP handler with CORS headers and correct MIME types."""

    def end_headers(self):
        # Add CORS headers so modules load correctly
        self.send_header('Access-Control-Allow-Origin', '*')
        self.send_header('Access-Control-Allow-Methods', 'GET, OPTIONS')
        self.send_header('Access-Control-Allow-Headers', '*')
        self.send_header('Cache-Control', 'no-cache, no-store, must-revalidate')
        super().end_headers()

    def guess_type(self, path):
        """Override to ensure .js files get application/javascript."""
        clean_path = path.split('?')[0].split('#')[0]
        base, ext = os.path.splitext(clean_path)
        if ext in ('.js', '.mjs'):
            return 'application/javascript'
        if ext == '.css':
            return 'text/css'
        if ext == '.html':
            return 'text/html'
        if ext == '.json':
            return 'application/json'
        if ext == '.svg':
            return 'image/svg+xml'
        return super().guess_type(clean_path)

    def log_message(self, format, *args):
        # Colorful logging
        sys.stderr.write(f"[HUNT Server] {args[0]}\n")

if __name__ == '__main__':
    os.chdir(os.path.dirname(os.path.abspath(__file__)))
    
    with socketserver.TCPServer(("", PORT), CORSHandler) as httpd:
        print(f"""
==============================================
      HUNT Dev Server
      Running at: http://localhost:{PORT}
      Press Ctrl+C to stop
==============================================
        """)
        try:
            httpd.serve_forever()
        except KeyboardInterrupt:
            print("\nServer stopped.")
