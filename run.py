from app import create_app, db
from app.models import Role, User, RedCardType, SensorType, SensorData, SensorSimulation
import logging
from sqlalchemy.exc import IntegrityError
from sqlalchemy import text
import random
import threading
import time

# 配置日志
logging.basicConfig(level=logging.DEBUG)
logger = logging.getLogger(__name__)

app = create_app()

# 后台线程生成模拟数据
def background_simulation_task():
    with app.app_context():
        while True:
            try:
                # 获取所有激活的传感器模拟配置
                active_simulations = SensorSimulation.query.filter_by(is_active=True).all()
                
                for simulation in active_simulations:
                    if simulation.sensor:
                        # 根据配置的范围生成随机值
                        value = random.uniform(simulation.min_value, simulation.max_value)
                        
                        # 将数据存入数据库
                        sensor_data = SensorData(
                            sensor_id=simulation.sensor.id,
                            value=value
                        )
                        db.session.add(sensor_data)
                
                # 提交数据库事务
                if active_simulations:
                    try:
                        db.session.commit()
                        logger.debug(f'后台生成 {len(active_simulations)} 个传感器的模拟数据')
                    except Exception as e:
                        db.session.rollback()
                        logger.error(f'保存传感器数据失败: {e}')
                
                # 等待1秒再检查
                time.sleep(1)
            except Exception as e:
                logger.error(f'后台模拟任务错误: {e}')
                time.sleep(5)

# 启动后台模拟线程
simulation_thread = threading.Thread(target=background_simulation_task, daemon=True)
simulation_thread.start()
logger.info('后台模拟数据生成线程已启动')

# 配置日志
logging.basicConfig(level=logging.DEBUG)
logger = logging.getLogger(__name__)

app = create_app()

# 初始化数据库
with app.app_context():
    logger.info('开始初始化数据库...')
    db.create_all()
    logger.info('数据库表创建成功')

    # 检查并添加用户表字段
    user_cols = {
        row[1]
        for row in db.session.execute(text("PRAGMA table_info('user')")).fetchall()
    }
    if 'manufacturing_unit_id' not in user_cols:
        db.session.execute(text('ALTER TABLE "user" ADD COLUMN manufacturing_unit_id INTEGER'))
    if 'name' not in user_cols:
        db.session.execute(text('ALTER TABLE "user" ADD COLUMN name TEXT'))
    if 'hpt_id' not in user_cols:
        db.session.execute(text('ALTER TABLE "user" ADD COLUMN hpt_id INTEGER'))
    if 'job_title_id' not in user_cols:
        db.session.execute(text('ALTER TABLE "user" ADD COLUMN job_title_id INTEGER'))
    db.session.commit()

    # 检查并添加红卡表字段
    red_cols = {
        row[1]
        for row in db.session.execute(text("PRAGMA table_info('red_card')")).fetchall()
    }
    if 'serial_no' not in red_cols:
        db.session.execute(text("ALTER TABLE red_card ADD COLUMN serial_no TEXT"))
    if 'report_date' not in red_cols:
        db.session.execute(text("ALTER TABLE red_card ADD COLUMN report_date TEXT"))
    if 'reporter_name' not in red_cols:
        db.session.execute(text("ALTER TABLE red_card ADD COLUMN reporter_name TEXT"))
    if 'shift' not in red_cols:
        db.session.execute(text("ALTER TABLE red_card ADD COLUMN shift TEXT"))
    if 'card_type' not in red_cols:
        db.session.execute(text("ALTER TABLE red_card ADD COLUMN card_type TEXT"))
    if 'handler_name' not in red_cols:
        db.session.execute(text("ALTER TABLE red_card ADD COLUMN handler_name TEXT"))
    if 'temporary_measures' not in red_cols:
        db.session.execute(text("ALTER TABLE red_card ADD COLUMN temporary_measures TEXT"))
    if 'corrective_measures' not in red_cols:
        db.session.execute(text("ALTER TABLE red_card ADD COLUMN corrective_measures TEXT"))
    if 'expected_completion_date' not in red_cols:
        db.session.execute(text("ALTER TABLE red_card ADD COLUMN expected_completion_date TEXT"))
    if 'countermeasure_level' not in red_cols:
        db.session.execute(text("ALTER TABLE red_card ADD COLUMN countermeasure_level TEXT"))
    if 'completion_time' not in red_cols:
        db.session.execute(text("ALTER TABLE red_card ADD COLUMN completion_time TEXT"))
    if 'processing_started_at' not in red_cols:
        db.session.execute(text("ALTER TABLE red_card ADD COLUMN processing_started_at DATETIME"))
    if 'completed_at' not in red_cols:
        db.session.execute(text("ALTER TABLE red_card ADD COLUMN completed_at DATETIME"))
    if 'improvement_suggestion' not in red_cols:
        db.session.execute(text("ALTER TABLE red_card ADD COLUMN improvement_suggestion TEXT"))
    db.session.execute(text("CREATE UNIQUE INDEX IF NOT EXISTS idx_red_card_serial_no ON red_card(serial_no)"))
    db.session.commit()

    # 创建默认红卡类型
    if RedCardType.query.count() == 0:
        db.session.add_all([
            RedCardType(name='安全类', sort_order=1, is_active=True),
            RedCardType(name='损坏类', sort_order=2, is_active=True),
            RedCardType(name='难于项', sort_order=3, is_active=True),
            RedCardType(name='润滑类', sort_order=4, is_active=True),
        ])
        db.session.commit()
    
    # 创建默认角色
    logger.info('创建默认角色...')
    admin_permissions = {
        'users': ['read', 'create', 'update', 'delete'],
        'roles': ['read', 'create', 'update', 'delete'],
        'masterdata': ['read', 'create', 'update', 'delete'],
        'redcards': ['delete']
    }
    user_permissions = {
        'users': ['read'],
        'masterdata': ['read']
    }

    admin_role = Role.query.filter_by(name='admin').first()
    if not admin_role:
        admin_role = Role(name='admin', permissions=admin_permissions)
        db.session.add(admin_role)

    user_role = Role.query.filter_by(name='user').first()
    if not user_role:
        user_role = Role(name='user', permissions=user_permissions)
        db.session.add(user_role)

    db.session.commit()
    logger.info('默认角色创建成功')
    
    # 创建默认管理员账号
    logger.info('创建默认管理员账号...')
    admin_user = User.query.filter_by(email='admin@example.com').first()
    if not admin_user and admin_role:
        admin_user = User(email='admin@example.com', role_id=admin_role.id)
        admin_user.password = 'admin123'
        db.session.add(admin_user)
        db.session.commit()
        logger.info('默认管理员账号创建成功')
    elif not admin_role:
        logger.error('创建管理员账号失败：找不到admin角色')
    
    # 创建默认传感器类型
    logger.info('创建默认传感器类型...')
    if SensorType.query.count() == 0:
        sensor_types = [
            SensorType(name='温度'),
            SensorType(name='压力'),
            SensorType(name='湿度'),
            SensorType(name='振动'),
            SensorType(name='流量')
        ]
        db.session.add_all(sensor_types)
        db.session.commit()
        logger.info('默认传感器类型创建成功')

if __name__ == '__main__':
    app.run(debug=True, host='0.0.0.0', port=5000)
