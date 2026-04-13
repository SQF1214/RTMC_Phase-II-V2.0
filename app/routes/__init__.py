from app.routes.main import bp as main_bp
from app.routes.auth import bp as auth_bp
from app.routes.users import bp as users_bp
from app.routes.masterdata import bp as masterdata_bp
from app.routes.redcard import bp as redcard_bp
from app.routes.machine_monitoring import bp as machine_monitoring_bp
from app.routes.sensor import bp as sensor_bp
from app.routes.re import bp as re_bp
from app.routes.whywhy import bp as whywhy_bp

# 导出蓝图
bp = main_bp
auth = auth_bp
users = users_bp
masterdata = masterdata_bp
redcard = redcard_bp
machine_monitoring = machine_monitoring_bp
sensor = sensor_bp
re = re_bp
whywhy = whywhy_bp
