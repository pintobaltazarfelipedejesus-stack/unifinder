
import os
from flask import Flask, render_template, jsonify
from dotenv import load_dotenv
from supabase import create_client, Client

# ==========================================
# UNIFINDER - CONFIGURACIÓN PRINCIPAL
# ==========================================

load_dotenv()

app = Flask(__name__)

# ==========================================
# CONEXIÓN CON SUPABASE
# ==========================================

SUPABASE_URL = os.getenv("SUPABASE_URL")
SUPABASE_KEY = os.getenv("SUPABASE_KEY")

supabase: Client | None = None

if SUPABASE_URL and SUPABASE_KEY:
    supabase = create_client(
        SUPABASE_URL,
        SUPABASE_KEY
    )

# ==========================================
# PÁGINA PRINCIPAL
# ==========================================

@app.route("/")
def inicio():
    return render_template("index.html")


# ==========================================
# CONFIGURACIÓN PÚBLICA PARA EL FRONTEND
# ==========================================

@app.route("/api/config")
def api_config():

    if not SUPABASE_URL or not SUPABASE_KEY:
        return jsonify({
            "error": "Supabase no está configurado."
        }), 500

    return jsonify({
        "supabase_url": SUPABASE_URL,
        "supabase_key": SUPABASE_KEY
    })


# ==========================================
# ESTADO DEL SERVIDOR
# ==========================================

@app.route("/health")
def health():
    return jsonify({
        "status": "ok",
        "app": "UniFinder",
        "supabase_configured": supabase is not None
    })


# ==========================================
# PRUEBA DE CONEXIÓN CON SUPABASE
# ==========================================

@app.route("/test-supabase")
def test_supabase():

    if supabase is None:
        return jsonify({
            "conexion": "error",
            "mensaje": "Supabase no está configurado."
        }), 500

    try:
        respuesta = (
            supabase
            .table("institutions")
            .select("*")
            .limit(1)
            .execute()
        )

        return jsonify({
            "conexion": "exitosa",
            "lectura": "correcta",
            "datos_encontrados": len(respuesta.data)
        })

    except Exception as e:
        app.logger.exception("Error al consultar Supabase")

        return jsonify({
            "conexion": "error",
            "mensaje": str(e)
        }), 500


# ==========================================
# INICIO DEL SERVIDOR
# ==========================================

if __name__ == "__main__":
    app.run(
        host="127.0.0.1",
        port=5000,
        debug=True
    )
