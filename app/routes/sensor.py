from flask import Blueprint, render_template, session, jsonify, request, redirect, url_for
from app import db
from app.models import User, SensorType, Sensor, SensorSimulation, SensorData
import random

# 创建蓝图
bp = Blueprint('sensor', __name__)

@bp.route('/sensor-masterdata')
def sensor_masterdata():
    if 'user_id' not in session:
        return redirect(url_for('auth.login'))
    user = User.query.get(session['user_id'])
    if 'masterdata' not in user.role.permissions or 'read' not in user.role.permissions['masterdata']:
        return render_template('forbidden.html', user=user, message='当前账号无权限访问传感器主数据，如需要权限请向 admin 申请。'), 403
    return render_template('sensor_masterdata.html', user=user)

@bp.route('/api/sensor-types', methods=['GET', 'POST'])
def api_sensor_types():
    if 'user_id' not in session:
        return jsonify({'error': 'Unauthorized'}), 401
    user = User.query.get(session['user_id'])
    perms = user.role.permissions or {}

    if request.method == 'GET':
        types = SensorType.query.all()
        return jsonify([{
            'id': t.id,
            'name': t.name
        } for t in types])

    elif request.method == 'POST':
        if 'masterdata' not in perms or 'create' not in perms.get('masterdata', []):
            return jsonify({'error': 'Forbidden'}), 403
        data = request.json
        if not data or 'name' not in data:
            return jsonify({'error': 'Invalid data'}), 400
        new_type = SensorType(name=data['name'])
        db.session.add(new_type)
        db.session.commit()
        return jsonify({
            'id': new_type.id,
            'name': new_type.name
        }), 201

@bp.route('/api/sensor-types/<int:type_id>', methods=['GET', 'PUT', 'DELETE'])
def api_sensor_type(type_id):
    if 'user_id' not in session:
        return jsonify({'error': 'Unauthorized'}), 401
    user = User.query.get(session['user_id'])
    perms = user.role.permissions or {}

    target_type = SensorType.query.get(type_id)
    if not target_type:
        return jsonify({'error': 'Sensor type not found'}), 404

    if request.method == 'GET':
        return jsonify({
            'id': target_type.id,
            'name': target_type.name
        })

    if request.method == 'PUT':
        if 'masterdata' not in perms or 'update' not in perms.get('masterdata', []):
            return jsonify({'error': 'Forbidden'}), 403
        data = request.json
        if 'name' in data:
            target_type.name = data['name']
        db.session.commit()
        return jsonify({
            'id': target_type.id,
            'name': target_type.name
        })

    elif request.method == 'DELETE':
        if 'masterdata' not in perms or 'delete' not in perms.get('masterdata', []):
            return jsonify({'error': 'Forbidden'}), 403
        db.session.delete(target_type)
        db.session.commit()
        return jsonify({'message': 'Sensor type deleted'}), 200

@bp.route('/api/sensors', methods=['GET', 'POST'])
def api_sensors():
    if 'user_id' not in session:
        return jsonify({'error': 'Unauthorized'}), 401
    user = User.query.get(session['user_id'])
    perms = user.role.permissions or {}

    if request.method == 'GET':
        sensors = Sensor.query.all()
        return jsonify([{
            'id': s.id,
            'sensor_id': s.sensor_id,
            'name': s.name,
            'description': s.description,
            'sensor_type_id': s.sensor_type_id,
            'sensor_type_name': s.sensor_type.name if s.sensor_type else None,
            'unit': s.unit
        } for s in sensors])

    elif request.method == 'POST':
        if 'masterdata' not in perms or 'create' not in perms.get('masterdata', []):
            return jsonify({'error': 'Forbidden'}), 403
        data = request.json
        if not data or 'sensor_id' not in data or 'name' not in data or 'sensor_type_id' not in data or 'unit' not in data:
            return jsonify({'error': 'Invalid data'}), 400
        new_sensor = Sensor(
            sensor_id=data['sensor_id'],
            name=data['name'],
            description=data.get('description', ''),
            sensor_type_id=data['sensor_type_id'],
            machine_type_id=data.get('machine_type_id'),
            machine_id=data.get('machine_id'),
            component_id=data.get('component_id'),
            equipment_id=data.get('equipment_id'),
            unit=data['unit']
        )
        db.session.add(new_sensor)
        db.session.commit()
        return jsonify({
            'id': new_sensor.id,
            'sensor_id': new_sensor.sensor_id,
            'name': new_sensor.name,
            'description': new_sensor.description,
            'sensor_type_id': new_sensor.sensor_type_id,
            'unit': new_sensor.unit
        }), 201

@bp.route('/api/sensors/<int:sensor_id>', methods=['GET', 'PUT', 'DELETE'])
def api_sensor(sensor_id):
    if 'user_id' not in session:
        return jsonify({'error': 'Unauthorized'}), 401
    user = User.query.get(session['user_id'])
    perms = user.role.permissions or {}

    target_sensor = Sensor.query.get(sensor_id)
    if not target_sensor:
        return jsonify({'error': 'Sensor not found'}), 404

    if request.method == 'GET':
        return jsonify({
            'id': target_sensor.id,
            'sensor_id': target_sensor.sensor_id,
            'name': target_sensor.name,
            'description': target_sensor.description,
            'sensor_type_id': target_sensor.sensor_type_id,
            'sensor_type_name': target_sensor.sensor_type.name if target_sensor.sensor_type else None,
            'unit': target_sensor.unit
        })

    if request.method == 'PUT':
        if 'masterdata' not in perms or 'update' not in perms.get('masterdata', []):
            return jsonify({'error': 'Forbidden'}), 403
        data = request.json
        if 'sensor_id' in data:
            target_sensor.sensor_id = data['sensor_id']
        if 'name' in data:
            target_sensor.name = data['name']
        if 'description' in data:
            target_sensor.description = data['description']
        if 'sensor_type_id' in data:
            target_sensor.sensor_type_id = data['sensor_type_id']
        if 'machine_type_id' in data:
            target_sensor.machine_type_id = data['machine_type_id']
        if 'machine_id' in data:
            target_sensor.machine_id = data['machine_id']
        if 'component_id' in data:
            target_sensor.component_id = data['component_id']
        if 'equipment_id' in data:
            target_sensor.equipment_id = data['equipment_id']
        if 'unit' in data:
            target_sensor.unit = data['unit']
        db.session.commit()
        return jsonify({
            'id': target_sensor.id,
            'sensor_id': target_sensor.sensor_id,
            'name': target_sensor.name,
            'description': target_sensor.description,
            'sensor_type_id': target_sensor.sensor_type_id,
            'unit': target_sensor.unit
        })

    elif request.method == 'DELETE':
        if 'masterdata' not in perms or 'delete' not in perms.get('masterdata', []):
            return jsonify({'error': 'Forbidden'}), 403
        db.session.delete(target_sensor)
        db.session.commit()
        return jsonify({'message': 'Sensor deleted'}), 200

@bp.route('/api/sensor-simulations', methods=['GET', 'POST'])
def api_sensor_simulations():
    if 'user_id' not in session:
        return jsonify({'error': 'Unauthorized'}), 401
    user = User.query.get(session['user_id'])
    perms = user.role.permissions or {}

    if request.method == 'GET':
        simulations = SensorSimulation.query.all()
        return jsonify([{
            'id': s.id,
            'sensor_id': s.sensor_id,
            'sensor_name': s.sensor.name if s.sensor else None,
            'sensor_id_str': s.sensor.sensor_id if s.sensor else None,
            'min_value': s.min_value,
            'max_value': s.max_value,
            'frequency': s.frequency,
            'is_active': s.is_active
        } for s in simulations])

    elif request.method == 'POST':
        if 'masterdata' not in perms or 'create' not in perms.get('masterdata', []):
            return jsonify({'error': 'Forbidden'}), 403
        data = request.json
        if not data or 'sensor_id' not in data or 'min_value' not in data or 'max_value' not in data or 'frequency' not in data:
            return jsonify({'error': 'Invalid data'}), 400
        new_simulation = SensorSimulation(
            sensor_id=data['sensor_id'],
            min_value=data['min_value'],
            max_value=data['max_value'],
            frequency=data['frequency'],
            is_active=data.get('is_active', False)
        )
        db.session.add(new_simulation)
        db.session.commit()
        return jsonify({
            'id': new_simulation.id,
            'sensor_id': new_simulation.sensor_id,
            'min_value': new_simulation.min_value,
            'max_value': new_simulation.max_value,
            'frequency': new_simulation.frequency,
            'is_active': new_simulation.is_active
        }), 201

@bp.route('/api/sensor-simulations/<int:simulation_id>', methods=['GET', 'PUT', 'DELETE'])
def api_sensor_simulation(simulation_id):
    if 'user_id' not in session:
        return jsonify({'error': 'Unauthorized'}), 401
    user = User.query.get(session['user_id'])
    perms = user.role.permissions or {}

    target_simulation = SensorSimulation.query.get(simulation_id)
    if not target_simulation:
        return jsonify({'error': 'Simulation not found'}), 404

    if request.method == 'GET':
        sensor_name = target_simulation.sensor.name if target_simulation.sensor else None
        sensor_id_str = target_simulation.sensor.sensor_id if target_simulation.sensor else None
        return jsonify({
            'id': target_simulation.id,
            'sensor_id': target_simulation.sensor_id,
            'sensor_name': sensor_name,
            'sensor_id_str': sensor_id_str,
            'min_value': target_simulation.min_value,
            'max_value': target_simulation.max_value,
            'frequency': target_simulation.frequency,
            'is_active': target_simulation.is_active
        })

    if request.method == 'PUT':
        if 'masterdata' not in perms or 'update' not in perms.get('masterdata', []):
            return jsonify({'error': 'Forbidden'}), 403
        data = request.json
        if 'sensor_id' in data:
            target_simulation.sensor_id = data['sensor_id']
        if 'min_value' in data:
            target_simulation.min_value = data['min_value']
        if 'max_value' in data:
            target_simulation.max_value = data['max_value']
        if 'frequency' in data:
            target_simulation.frequency = data['frequency']
        if 'is_active' in data:
            target_simulation.is_active = data['is_active']
        db.session.commit()
        return jsonify({
            'id': target_simulation.id,
            'sensor_id': target_simulation.sensor_id,
            'min_value': target_simulation.min_value,
            'max_value': target_simulation.max_value,
            'frequency': target_simulation.frequency,
            'is_active': target_simulation.is_active
        })

    elif request.method == 'DELETE':
        if 'masterdata' not in perms or 'delete' not in perms.get('masterdata', []):
            return jsonify({'error': 'Forbidden'}), 403
        db.session.delete(target_simulation)
        db.session.commit()
        return jsonify({'message': 'Simulation deleted'}), 200

# 传感器实时模拟数据 API
@bp.route('/api/sensor-simulations/realtime')
def api_sensor_realtime():
    if 'user_id' not in session:
        return jsonify({'error': 'Unauthorized'}), 401
    
    # 获取所有激活的传感器模拟配置
    active_simulations = SensorSimulation.query.filter_by(is_active=True).all()
    
    # 生成实时模拟数据
    realtime_data = []
    for simulation in active_simulations:
        if simulation.sensor:
            # 根据配置的范围生成随机值
            value = random.uniform(simulation.min_value, simulation.max_value)
            
            # 将数据存入数据库
            sensor_data = SensorData(
                sensor_id=simulation.sensor.id,
                value=value,
                timestamp=db.func.current_timestamp()
            )
            db.session.add(sensor_data)
            
            realtime_data.append({
                'sensor_id': simulation.sensor.id,
                'sensor_id_str': simulation.sensor.sensor_id,
                'sensor_name': simulation.sensor.name,
                'value': round(value, 2),
                'unit': simulation.sensor.unit,
                'timestamp': db.func.current_timestamp().isoformat()
            })
    
    # 提交数据库事务
    try:
        db.session.commit()
    except Exception as e:
        db.session.rollback()
        print(f"Error saving sensor data: {e}")
    
    return jsonify(realtime_data)

# 传感器数据查看页面
@bp.route('/sensor-data-view')
def sensor_data_view():
    if 'user_id' not in session:
        return redirect(url_for('auth.login'))
    user = User.query.get(session['user_id'])
    if 'masterdata' not in user.role.permissions or 'read' not in user.role.permissions['masterdata']:
        return render_template('forbidden.html', user=user, message='当前账号无权限访问传感器数据查看，如需要权限请向 admin 申请。'), 403
    return render_template('sensor_data_view.html', user=user)

# 获取传感器数据 API
@bp.route('/api/sensor-data')
def api_sensor_data():
    if 'user_id' not in session:
        return jsonify({'error': 'Unauthorized'}), 401
    
    # 获取查询参数
    sensor_id = request.args.get('sensor_id')
    start_time = request.args.get('start_time')
    end_time = request.args.get('end_time')
    limit = request.args.get('limit', 1000, type=int)
    
    # 构建查询
    query = SensorData.query
    
    if sensor_id:
        query = query.filter_by(sensor_id=sensor_id)
    
    if start_time:
        query = query.filter(SensorData.timestamp >= start_time)
    
    if end_time:
        query = query.filter(SensorData.timestamp <= end_time)
    
    # 按时间降序排序并限制数量
    sensor_data = query.order_by(SensorData.timestamp.desc()).limit(limit).all()
    
    # 转换为JSON格式
    result = []
    for data in sensor_data:
        sensor_id_str = data.sensor.sensor_id if data.sensor else None
        sensor_name = data.sensor.name if data.sensor else None
        unit = data.sensor.unit if data.sensor else None
        result.append({
            'id': data.id,
            'sensor_id': data.sensor_id,
            'sensor_id_str': sensor_id_str,
            'sensor_name': sensor_name,
            'value': data.value,
            'unit': unit,
            'timestamp': data.timestamp.isoformat()
        })
    
    return jsonify(result)

# 获取所有传感器列表 API
@bp.route('/api/sensors/list')
def api_sensors_list():
    if 'user_id' not in session:
        return jsonify({'error': 'Unauthorized'}), 401
    
    sensors = Sensor.query.all()
    result = []
    for sensor in sensors:
        result.append({
            'id': sensor.id,
            'sensor_id': sensor.sensor_id,
            'name': sensor.name,
            'unit': sensor.unit
        })
    
    return jsonify(result)
