import sys
import os

# Add current directory to Python path
sys.path.insert(0, os.path.dirname(__file__))

from a2wsgi import ASGIMiddleware
from app.main import app

# WSGI application entrypoint for Passenger / cPanel / hPanel
application = ASGIMiddleware(app)
