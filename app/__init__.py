from flask import Flask
from flask_sqlalchemy import SQLAlchemy
from flask_bcrypt import Bcrypt
import logging
from app.config.config import DevelopmentConfig

# 配置日志
logging.basicConfig(level=logging.DEBUG)
logger = logging.getLogger(__name__)

# 初始化扩展
db = SQLAlchemy()
bcrypt = Bcrypt()

def create_app(config_class=DevelopmentConfig):
    """创建和配置Flask应用"""
    app = Flask(__name__, 
                static_folder='../static',
                template_folder='../templates')
    app.config.from_object(config_class)
    
    # 初始化扩展
    db.init_app(app)
    bcrypt.init_app(app)
    
    # 注册蓝图
    from app.routes import main_bp, auth_bp, users_bp, masterdata_bp, redcard_bp, machine_monitoring_bp, sensor_bp, re_bp, whywhy_bp
    app.register_blueprint(main_bp)
    app.register_blueprint(auth_bp)
    app.register_blueprint(users_bp)
    app.register_blueprint(masterdata_bp)
    app.register_blueprint(redcard_bp)
    app.register_blueprint(machine_monitoring_bp)
    app.register_blueprint(sensor_bp)
    app.register_blueprint(re_bp)
    app.register_blueprint(whywhy_bp)
    
    return app
