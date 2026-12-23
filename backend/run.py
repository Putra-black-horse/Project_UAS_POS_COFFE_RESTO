import os
from app import create_app
from app.config import Config

init_db = os.getenv('SKIP_DB_INIT', '0') != '1'
app = create_app(init_db=init_db)

if __name__ == '__main__':
    app.run(host='0.0.0.0', port=Config.PORT, debug=(Config.FLASK_ENV == 'development'))
