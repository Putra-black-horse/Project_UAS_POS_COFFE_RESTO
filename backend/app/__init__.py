from flask import Flask, jsonify, request
from flask_cors import CORS
from pymysql.err import OperationalError
from .config import Config
from .db_init import ensure_schema_and_seed
from .routes.auth import auth_bp
from .routes.master import master_bp
from .routes.pesanan import pesanan_bp
from .routes.payments import payments_bp
from .routes.reports import reports_bp


def create_app(init_db: bool = True) -> Flask:
    app = Flask(__name__)
    app.config['SECRET_KEY'] = Config.SECRET_KEY

    CORS(
        app,
        resources={r'/api/*': {'origins': Config.CORS_ORIGINS}},
        supports_credentials=True,
    )

    state = {'db_initialized': not init_db}

    if init_db:
        try:
            ensure_schema_and_seed()
            state['db_initialized'] = True
        except OperationalError as exc:
            print(
                f"[PERINGATAN] MySQL Laragon ({Config.DB_HOST}:{Config.DB_PORT}) belum aktif: {exc}\n"
                "Silakan klik 'Start All' di aplikasi Laragon. Server Flask tetap berjalan dan akan "
                "menginisialisasi database otomatis saat MySQL aktif."
            )

    @app.before_request
    def _ensure_db_ready():
        if state['db_initialized']:
            return None
        if request.path == '/api/payments/config':
            return None
        try:
            ensure_schema_and_seed()
            state['db_initialized'] = True
        except OperationalError:
            return (
                jsonify(
                    {
                        'error': (
                            f'Tidak dapat terhubung ke MySQL Laragon ({Config.DB_HOST}:{Config.DB_PORT}). '
                            'Pastikan MySQL di Laragon sudah dinyalakan (Start All).'
                        )
                    }
                ),
                503,
            )
        return None

    @app.errorhandler(OperationalError)
    def _handle_mysql_error(_exc):
        state['db_initialized'] = False
        return (
            jsonify(
                {
                    'error': (
                        f'Koneksi ke MySQL Laragon ({Config.DB_HOST}:{Config.DB_PORT}) terputus. '
                        'Pastikan layanan MySQL di Laragon sedang berjalan.'
                    )
                }
            ),
            503,
        )

    app.register_blueprint(auth_bp)
    app.register_blueprint(master_bp)
    app.register_blueprint(pesanan_bp)
    app.register_blueprint(payments_bp)
    app.register_blueprint(reports_bp)

    return app
