from flask import Blueprint, render_template, session, jsonify, request, redirect, url_for
from app import db
from app.models import User, MachineType, Machine, MachineComponent, Equipment, MaterialType, Material
from app.models.base import equipment_material
from sqlalchemy.exc import IntegrityError

# 创建蓝图
bp = Blueprint('masterdata', __name__)

@bp.route('/masterdata')
def masterdata():
    """主数据管理页面"""
    if 'user_id' not in session:
        return redirect(url_for('auth.login'))
    user = User.query.get(session['user_id'])
    if 'masterdata' not in user.role.permissions or 'read' not in user.role.permissions['masterdata']:
        return render_template('forbidden.html', user=user, message='当前账号无权限访问设备主数据，如需要权限请向 admin 申请。'), 403
    return render_template('masterdata.html', user=user)

@bp.route('/mro')
def mro():
    if 'user_id' not in session:
        return redirect(url_for('auth.login'))
    user = User.query.get(session['user_id'])
    if 'masterdata' not in user.role.permissions or 'read' not in user.role.permissions['masterdata']:
        return render_template('forbidden.html', user=user, message='当前账号无权限访问 MRO 主数据，如需要权限请向 admin 申请。'), 403
    return render_template('mro.html', user=user)

@bp.route('/api/machine-types', methods=['GET', 'POST'])
def api_machine_types():
    if 'user_id' not in session:
        return jsonify({'error': 'Unauthorized'}), 401
    user = User.query.get(session['user_id'])
    perms = user.role.permissions or {}

    if request.method == 'GET':
        types = MachineType.query.all()
        return jsonify([{
            'id': t.id,
            'name': t.name,
            'description': t.description,
            'created_at': t.created_at.isoformat() if t.created_at else None,
            'updated_at': t.updated_at.isoformat() if t.updated_at else None
        } for t in types])

    elif request.method == 'POST':
        if 'masterdata' not in perms or 'create' not in perms.get('masterdata', []):
            return jsonify({'error': 'Forbidden'}), 403
        data = request.json
        if not data or 'name' not in data:
            return jsonify({'error': 'Invalid data'}), 400
        new_type = MachineType(name=data['name'], description=data.get('description', ''))
        db.session.add(new_type)
        db.session.commit()
        return jsonify({
            'id': new_type.id,
            'name': new_type.name,
            'description': new_type.description
        }), 201

@bp.route('/api/machine-types/<int:type_id>', methods=['GET', 'PUT', 'DELETE'])
def api_machine_type(type_id):
    if 'user_id' not in session:
        return jsonify({'error': 'Unauthorized'}), 401
    user = User.query.get(session['user_id'])
    perms = user.role.permissions or {}

    target_type = MachineType.query.get(type_id)
    if not target_type:
        return jsonify({'error': 'Machine type not found'}), 404

    if request.method == 'GET':
        return jsonify({
            'id': target_type.id,
            'name': target_type.name,
            'description': target_type.description
        })

    if request.method == 'PUT':
        if 'masterdata' not in perms or 'update' not in perms.get('masterdata', []):
            return jsonify({'error': 'Forbidden'}), 403
        data = request.json
        if 'name' in data:
            target_type.name = data['name']
        if 'description' in data:
            target_type.description = data['description']
        db.session.commit()
        return jsonify({
            'id': target_type.id,
            'name': target_type.name,
            'description': target_type.description
        })

    elif request.method == 'DELETE':
        if 'masterdata' not in perms or 'delete' not in perms.get('masterdata', []):
            return jsonify({'error': 'Forbidden'}), 403
        db.session.delete(target_type)
        db.session.commit()
        return jsonify({'message': 'Machine type deleted'}), 200

@bp.route('/api/machines', methods=['GET', 'POST'])
def api_machines():
    if 'user_id' not in session:
        return jsonify({'error': 'Unauthorized'}), 401
    user = User.query.get(session['user_id'])
    perms = user.role.permissions or {}

    if request.method == 'GET':
        machine_type_id = request.args.get('machine_type_id')
        if machine_type_id:
            machines = Machine.query.filter_by(machine_type_id=machine_type_id).all()
        else:
            machines = Machine.query.all()
        return jsonify([{
            'id': m.id,
            'machine_id': m.machine_id,
            'name': m.name,
            'description': m.description,
            'machine_type_id': m.machine_type_id,
            'machine_type_name': m.machine_type.name if m.machine_type else None
        } for m in machines])

    elif request.method == 'POST':
        if 'masterdata' not in perms or 'create' not in perms.get('masterdata', []):
            return jsonify({'error': 'Forbidden'}), 403
        data = request.json
        if not data or 'machine_id' not in data or 'name' not in data or 'machine_type_id' not in data:
            return jsonify({'error': 'Invalid data'}), 400
        new_machine = Machine(
            machine_id=data['machine_id'],
            name=data['name'],
            description=data.get('description', ''),
            machine_type_id=data['machine_type_id']
        )
        db.session.add(new_machine)
        db.session.commit()
        return jsonify({
            'id': new_machine.id,
            'machine_id': new_machine.machine_id,
            'name': new_machine.name,
            'description': new_machine.description,
            'machine_type_id': new_machine.machine_type_id
        }), 201

@bp.route('/api/machines/<int:machine_id>', methods=['GET', 'PUT', 'DELETE'])
def api_machine(machine_id):
    if 'user_id' not in session:
        return jsonify({'error': 'Unauthorized'}), 401
    user = User.query.get(session['user_id'])
    if 'masterdata' not in user.role.permissions:
        return jsonify({'error': 'Forbidden'}), 403

    target_machine = Machine.query.get(machine_id)
    if not target_machine:
        return jsonify({'error': 'Machine not found'}), 404

    if request.method == 'GET':
        if 'read' not in user.role.permissions['masterdata']:
            return jsonify({'error': 'Forbidden'}), 403
        return jsonify({
            'id': target_machine.id,
            'machine_id': target_machine.machine_id,
            'name': target_machine.name,
            'description': target_machine.description,
            'machine_type_id': target_machine.machine_type_id
        })

    if request.method == 'PUT':
        if 'update' not in user.role.permissions['masterdata']:
            return jsonify({'error': 'Forbidden'}), 403
        data = request.json
        if 'machine_id' in data:
            target_machine.machine_id = data['machine_id']
        if 'name' in data:
            target_machine.name = data['name']
        if 'description' in data:
            target_machine.description = data['description']
        if 'machine_type_id' in data:
            target_machine.machine_type_id = data['machine_type_id']
        db.session.commit()
        return jsonify({
            'id': target_machine.id,
            'machine_id': target_machine.machine_id,
            'name': target_machine.name,
            'description': target_machine.description,
            'machine_type_id': target_machine.machine_type_id
        })

    elif request.method == 'DELETE':
        if 'delete' not in user.role.permissions['masterdata']:
            return jsonify({'error': 'Forbidden'}), 403
        db.session.delete(target_machine)
        db.session.commit()
        return jsonify({'message': 'Machine deleted'}), 200

@bp.route('/api/machines/<int:machine_id>/tree', methods=['GET'])
def api_machine_tree(machine_id):
    if 'user_id' not in session:
        return jsonify({'error': 'Unauthorized'}), 401
    User.query.get(session['user_id'])

    machine = Machine.query.get(machine_id)
    if not machine:
        return jsonify({'error': 'Machine not found'}), 404

    components = MachineComponent.query.filter_by(machine_id=machine_id).order_by(MachineComponent.component_name.asc()).all()
    component_ids = [c.id for c in components]

    equipments_by_component = {}
    if component_ids:
        equipments = Equipment.query.filter(Equipment.component_id.in_(component_ids)).order_by(Equipment.equipment_id.asc()).all()
        for e in equipments:
            equipments_by_component.setdefault(e.component_id, []).append({
                'id': e.id,
                'equipment_id': e.equipment_id,
                'name': e.name or '',
                'description': e.description or ''
            })

    return jsonify({
        'machine': {
            'id': machine.id,
            'machine_id': machine.machine_id,
            'name': machine.name or '',
            'machine_type_id': machine.machine_type_id,
            'machine_type_name': machine.machine_type.name if machine.machine_type else None
        },
        'components': [{
            'id': c.id,
            'component_name': c.component_name,
            'description': c.description or '',
            'equipments': equipments_by_component.get(c.id, [])
        } for c in components]
    })

@bp.route('/api/machine-components', methods=['GET', 'POST'])
def api_machine_components():
    if 'user_id' not in session:
        return jsonify({'error': 'Unauthorized'}), 401
    user = User.query.get(session['user_id'])
    if 'masterdata' not in user.role.permissions:
        return jsonify({'error': 'Forbidden'}), 403

    if request.method == 'GET':
        if 'read' not in user.role.permissions['masterdata']:
            return jsonify({'error': 'Forbidden'}), 403
        machine_id = request.args.get('machine_id')
        if machine_id:
            components = MachineComponent.query.filter_by(machine_id=machine_id).all()
        else:
            components = MachineComponent.query.all()
        return jsonify([{
            'id': c.id,
            'component_name': c.component_name,
            'description': c.description,
            'machine_id': c.machine_id,
            'machine_name': c.machine.name if c.machine else None
        } for c in components])

    elif request.method == 'POST':
        if 'create' not in user.role.permissions['masterdata']:
            return jsonify({'error': 'Forbidden'}), 403
        data = request.json
        if not data or 'component_name' not in data or 'machine_id' not in data:
            return jsonify({'error': 'Invalid data'}), 400
        new_component = MachineComponent(
            component_name=data['component_name'],
            description=data.get('description', ''),
            machine_id=data['machine_id']
        )
        db.session.add(new_component)
        db.session.commit()
        return jsonify({
            'id': new_component.id,
            'component_name': new_component.component_name,
            'description': new_component.description,
            'machine_id': new_component.machine_id
        }), 201

@bp.route('/api/machine-components/<int:component_id>', methods=['GET', 'PUT', 'DELETE'])
def api_machine_component(component_id):
    if 'user_id' not in session:
        return jsonify({'error': 'Unauthorized'}), 401
    user = User.query.get(session['user_id'])
    if 'masterdata' not in user.role.permissions:
        return jsonify({'error': 'Forbidden'}), 403

    target_component = MachineComponent.query.get(component_id)
    if not target_component:
        return jsonify({'error': 'Machine component not found'}), 404

    if request.method == 'GET':
        if 'read' not in user.role.permissions['masterdata']:
            return jsonify({'error': 'Forbidden'}), 403
        return jsonify({
            'id': target_component.id,
            'component_name': target_component.component_name,
            'description': target_component.description,
            'machine_id': target_component.machine_id
        })

    if request.method == 'PUT':
        if 'update' not in user.role.permissions['masterdata']:
            return jsonify({'error': 'Forbidden'}), 403
        data = request.json
        if 'component_name' in data:
            target_component.component_name = data['component_name']
        if 'description' in data:
            target_component.description = data['description']
        if 'machine_id' in data:
            target_component.machine_id = data['machine_id']
        db.session.commit()
        return jsonify({
            'id': target_component.id,
            'component_name': target_component.component_name,
            'description': target_component.description,
            'machine_id': target_component.machine_id
        })

    elif request.method == 'DELETE':
        if 'delete' not in user.role.permissions['masterdata']:
            return jsonify({'error': 'Forbidden'}), 403
        db.session.delete(target_component)
        db.session.commit()
        return jsonify({'message': 'Machine component deleted'}), 200

@bp.route('/api/equipments', methods=['GET', 'POST'])
def api_equipments():
    if 'user_id' not in session:
        return jsonify({'error': 'Unauthorized'}), 401
    user = User.query.get(session['user_id'])
    if 'masterdata' not in user.role.permissions:
        return jsonify({'error': 'Forbidden'}), 403

    if request.method == 'GET':
        if 'read' not in user.role.permissions['masterdata']:
            return jsonify({'error': 'Forbidden'}), 403
        component_id = request.args.get('component_id')
        if component_id:
            equipments = Equipment.query.filter_by(component_id=component_id).all()
        else:
            equipments = Equipment.query.all()
        return jsonify([{
            'id': e.id,
            'equipment_id': e.equipment_id,
            'name': e.name,
            'description': e.description,
            'status': e.status,
            'component_id': e.component_id,
            'component_name': e.component.component_name if e.component else None
        } for e in equipments])

    elif request.method == 'POST':
        if 'create' not in user.role.permissions['masterdata']:
            return jsonify({'error': 'Forbidden'}), 403
        data = request.json
        if not data or 'equipment_id' not in data or 'name' not in data or 'component_id' not in data:
            return jsonify({'error': 'Invalid data'}), 400
        new_equipment = Equipment(
            equipment_id=data['equipment_id'],
            name=data['name'],
            description=data.get('description', ''),
            component_id=data['component_id'],
            status=data.get('status', 'normal')
        )
        db.session.add(new_equipment)
        db.session.commit()
        return jsonify({
            'id': new_equipment.id,
            'equipment_id': new_equipment.equipment_id,
            'name': new_equipment.name,
            'description': new_equipment.description,
            'status': new_equipment.status,
            'component_id': new_equipment.component_id
        }), 201

@bp.route('/api/equipments/<int:equipment_id>', methods=['GET', 'PUT', 'DELETE'])
def api_equipment(equipment_id):
    if 'user_id' not in session:
        return jsonify({'error': 'Unauthorized'}), 401
    user = User.query.get(session['user_id'])
    if 'masterdata' not in user.role.permissions:
        return jsonify({'error': 'Forbidden'}), 403

    target_equipment = Equipment.query.get(equipment_id)
    if not target_equipment:
        return jsonify({'error': 'Equipment not found'}), 404

    if request.method == 'GET':
        if 'read' not in user.role.permissions['masterdata']:
            return jsonify({'error': 'Forbidden'}), 403
        return jsonify({
            'id': target_equipment.id,
            'equipment_id': target_equipment.equipment_id,
            'name': target_equipment.name,
            'description': target_equipment.description,
            'status': target_equipment.status,
            'component_id': target_equipment.component_id
        })

    if request.method == 'PUT':
        if 'update' not in user.role.permissions['masterdata']:
            return jsonify({'error': 'Forbidden'}), 403
        data = request.json
        if 'equipment_id' in data:
            target_equipment.equipment_id = data['equipment_id']
        if 'name' in data:
            target_equipment.name = data['name']
        if 'description' in data:
            target_equipment.description = data['description']
        if 'component_id' in data:
            target_equipment.component_id = data['component_id']
        if 'status' in data:
            target_equipment.status = data['status']
        db.session.commit()
        return jsonify({
            'id': target_equipment.id,
            'equipment_id': target_equipment.equipment_id,
            'name': target_equipment.name,
            'description': target_equipment.description,
            'status': target_equipment.status,
            'component_id': target_equipment.component_id
        })

    elif request.method == 'DELETE':
        if 'delete' not in user.role.permissions['masterdata']:
            return jsonify({'error': 'Forbidden'}), 403
        db.session.delete(target_equipment)
        db.session.commit()
        return jsonify({'message': 'Equipment deleted'}), 200

@bp.route('/api/equipments/<int:equipment_id>/bom', methods=['GET', 'POST'])
def api_equipment_bom(equipment_id):
    if 'user_id' not in session:
        return jsonify({'error': 'Unauthorized'}), 401
    user = User.query.get(session['user_id'])
    if 'masterdata' not in user.role.permissions:
        return jsonify({'error': 'Forbidden'}), 403

    equipment = Equipment.query.get(equipment_id)
    if not equipment:
        return jsonify({'error': 'Equipment not found'}), 404

    if request.method == 'GET':
        if 'read' not in user.role.permissions['masterdata']:
            return jsonify({'error': 'Forbidden'}), 403
        return jsonify([{
            'id': m.id,
            'material_number': m.material_number,
            'material_description': m.material_description,
            'material_type_id': m.material_type_id,
            'material_type': m.material_type.material_type if m.material_type else None
        } for m in equipment.materials])

    if request.method == 'POST':
        if 'update' not in user.role.permissions['masterdata']:
            return jsonify({'error': 'Forbidden'}), 403
        data = request.json or {}
        material_id = data.get('material_id')
        if not material_id:
            return jsonify({'error': 'Invalid data'}), 400
        material = Material.query.get(material_id)
        if not material:
            return jsonify({'error': 'Material not found'}), 404
        try:
            db.session.execute(
                equipment_material.insert().values(equipment_id=equipment.id, material_id=material.id)
            )
            db.session.commit()
        except IntegrityError:
            db.session.rollback()
        return jsonify({'message': 'OK'}), 200

@bp.route('/api/equipments/<int:equipment_id>/bom/<int:material_id>', methods=['DELETE'])
def api_equipment_bom_item(equipment_id, material_id):
    if 'user_id' not in session:
        return jsonify({'error': 'Unauthorized'}), 401
    user = User.query.get(session['user_id'])
    if 'masterdata' not in user.role.permissions:
        return jsonify({'error': 'Forbidden'}), 403
    if 'update' not in user.role.permissions['masterdata']:
        return jsonify({'error': 'Forbidden'}), 403

    equipment = Equipment.query.get(equipment_id)
    if not equipment:
        return jsonify({'error': 'Equipment not found'}), 404
    db.session.execute(
        equipment_material.delete().where(
            db.and_(
                equipment_material.c.equipment_id == equipment_id,
                equipment_material.c.material_id == material_id
            )
        )
    )
    db.session.commit()
    return jsonify({'message': 'OK'}), 200

@bp.route('/api/material-types', methods=['GET', 'POST'])
def api_material_types():
    if 'user_id' not in session:
        return jsonify({'error': 'Unauthorized'}), 401
    user = User.query.get(session['user_id'])
    if 'masterdata' not in user.role.permissions:
        return jsonify({'error': 'Forbidden'}), 403

    if request.method == 'GET':
        if 'read' not in user.role.permissions['masterdata']:
            return jsonify({'error': 'Forbidden'}), 403
        types = MaterialType.query.order_by(MaterialType.material_type.asc()).all()
        return jsonify([{
            'id': t.id,
            'material_type': t.material_type
        } for t in types])

    if request.method == 'POST':
        if 'create' not in user.role.permissions['masterdata']:
            return jsonify({'error': 'Forbidden'}), 403
        data = request.json or {}
        material_type = str(data.get('material_type', '')).strip()
        if not material_type:
            return jsonify({'error': 'Invalid data'}), 400
        if MaterialType.query.filter_by(material_type=material_type).first():
            return jsonify({'error': 'Material type already exists'}), 400
        new_type = MaterialType(material_type=material_type)
        db.session.add(new_type)
        db.session.commit()
        return jsonify({'id': new_type.id, 'material_type': new_type.material_type}), 201

@bp.route('/api/material-types/<int:type_id>', methods=['GET', 'PUT', 'DELETE'])
def api_material_type(type_id):
    if 'user_id' not in session:
        return jsonify({'error': 'Unauthorized'}), 401
    user = User.query.get(session['user_id'])
    if 'masterdata' not in user.role.permissions:
        return jsonify({'error': 'Forbidden'}), 403

    target_type = MaterialType.query.get(type_id)
    if not target_type:
        return jsonify({'error': 'Material type not found'}), 404

    if request.method == 'GET':
        if 'read' not in user.role.permissions['masterdata']:
            return jsonify({'error': 'Forbidden'}), 403
        return jsonify({'id': target_type.id, 'material_type': target_type.material_type})

    if request.method == 'PUT':
        if 'update' not in user.role.permissions['masterdata']:
            return jsonify({'error': 'Forbidden'}), 403
        data = request.json or {}
        material_type = str(data.get('material_type', '')).strip()
        if not material_type:
            return jsonify({'error': 'Invalid data'}), 400
        existing = MaterialType.query.filter_by(material_type=material_type).first()
        if existing and existing.id != target_type.id:
            return jsonify({'error': 'Material type already exists'}), 400
        target_type.material_type = material_type
        db.session.commit()
        return jsonify({'id': target_type.id, 'material_type': target_type.material_type})

    if request.method == 'DELETE':
        if 'delete' not in user.role.permissions['masterdata']:
            return jsonify({'error': 'Forbidden'}), 403
        if target_type.materials:
            return jsonify({'error': 'Cannot delete material type with materials'}), 400
        db.session.delete(target_type)
        db.session.commit()
        return jsonify({'message': 'Material type deleted'}), 200

@bp.route('/api/materials', methods=['GET', 'POST'])
def api_materials():
    if 'user_id' not in session:
        return jsonify({'error': 'Unauthorized'}), 401
    user = User.query.get(session['user_id'])
    if 'masterdata' not in user.role.permissions:
        return jsonify({'error': 'Forbidden'}), 403

    if request.method == 'GET':
        if 'read' not in user.role.permissions['masterdata']:
            return jsonify({'error': 'Forbidden'}), 403
        q = str(request.args.get('q') or '').strip()
        type_id = request.args.get('material_type_id')
        query = Material.query
        if type_id:
            query = query.filter_by(material_type_id=type_id)
        if q:
            like = f"%{q}%"
            query = query.filter(
                db.or_(
                    Material.material_number.ilike(like),
                    Material.material_description.ilike(like)
                )
            )
        items = query.order_by(Material.material_number.asc()).all()
        return jsonify([{
            'id': m.id,
            'material_number': m.material_number,
            'material_description': m.material_description,
            'material_type_id': m.material_type_id,
            'material_type': m.material_type.material_type if m.material_type else None
        } for m in items])

    if request.method == 'POST':
        if 'create' not in user.role.permissions['masterdata']:
            return jsonify({'error': 'Forbidden'}), 403
        data = request.json or {}
        material_number, err = validate_material_number(data.get('material_number'))
        if err:
            return jsonify({'error': err}), 400
        material_description = str(data.get('material_description', '')).strip()
        if not material_description:
            return jsonify({'error': 'Material description is required'}), 400
        material_type_id = data.get('material_type_id')
        if not material_type_id:
            return jsonify({'error': 'Material type is required'}), 400
        if Material.query.filter_by(material_number=material_number).first():
            return jsonify({'error': 'Material number already exists'}), 400
        if not MaterialType.query.get(material_type_id):
            return jsonify({'error': 'Invalid material type'}), 400
        new_material = Material(
            material_number=material_number,
            material_description=material_description,
            material_type_id=material_type_id
        )
        db.session.add(new_material)
        db.session.commit()
        return jsonify({
            'id': new_material.id,
            'material_number': new_material.material_number,
            'material_description': new_material.material_description,
            'material_type_id': new_material.material_type_id
        }), 201

@bp.route('/api/materials/<int:material_id>', methods=['GET', 'PUT', 'DELETE'])
def api_material(material_id):
    if 'user_id' not in session:
        return jsonify({'error': 'Unauthorized'}), 401
    user = User.query.get(session['user_id'])
    if 'masterdata' not in user.role.permissions:
        return jsonify({'error': 'Forbidden'}), 403

    target_material = Material.query.get(material_id)
    if not target_material:
        return jsonify({'error': 'Material not found'}), 404

    if request.method == 'GET':
        if 'read' not in user.role.permissions['masterdata']:
            return jsonify({'error': 'Forbidden'}), 403
        return jsonify({
            'id': target_material.id,
            'material_number': target_material.material_number,
            'material_description': target_material.material_description,
            'material_type_id': target_material.material_type_id
        })

    if request.method == 'PUT':
        if 'update' not in user.role.permissions['masterdata']:
            return jsonify({'error': 'Forbidden'}), 403
        data = request.json or {}
        if 'material_number' in data:
            material_number, err = validate_material_number(data.get('material_number'))
            if err:
                return jsonify({'error': err}), 400
            existing = Material.query.filter_by(material_number=material_number).first()
            if existing and existing.id != target_material.id:
                return jsonify({'error': 'Material number already exists'}), 400
            target_material.material_number = material_number
        if 'material_description' in data:
            material_description = str(data.get('material_description', '')).strip()
            if not material_description:
                return jsonify({'error': 'Material description is required'}), 400
            target_material.material_description = material_description
        if 'material_type_id' in data:
            material_type_id = data.get('material_type_id')
            if not material_type_id or not MaterialType.query.get(material_type_id):
                return jsonify({'error': 'Invalid material type'}), 400
            target_material.material_type_id = material_type_id
        db.session.commit()
        return jsonify({
            'id': target_material.id,
            'material_number': target_material.material_number,
            'material_description': target_material.material_description,
            'material_type_id': target_material.material_type_id
        })

    if request.method == 'DELETE':
        if 'delete' not in user.role.permissions['masterdata']:
            return jsonify({'error': 'Forbidden'}), 403
        db.session.execute(
            equipment_material.delete().where(equipment_material.c.material_id == target_material.id)
        )
        db.session.delete(target_material)
        db.session.commit()
        return jsonify({'message': 'Material deleted'}), 200

@bp.route('/api/masterdata/tree')
def api_masterdata_tree():
    """获取完整的主数据树结构"""
    if 'user_id' not in session:
        return jsonify({'error': 'Unauthorized'}), 401
    user = User.query.get(session['user_id'])
    if 'masterdata' not in user.role.permissions or 'read' not in user.role.permissions['masterdata']:
        return jsonify({'error': 'Forbidden'}), 403

    equipment_bom_counts = dict(
        db.session.query(
            equipment_material.c.equipment_id,
            db.func.count(equipment_material.c.material_id)
        )
        .group_by(equipment_material.c.equipment_id)
        .all()
    )

    tree = []
    machine_types = MachineType.query.all()
    
    for mt in machine_types:
        type_bom_count = 0
        type_node = {
            'id': mt.id,
            'name': mt.name,
            'code': mt.name,
            'description': mt.description or '',
            'type': 'machine_type',
            'bom_count': 0,
            'children': []
        }
        
        for machine in mt.machines:
            machine_bom_count = 0
            machine_node = {
                'id': machine.id,
                'name': machine.name,
                'code': machine.machine_id,
                'description': machine.description or '',
                'type': 'machine',
                'bom_count': 0,
                'children': []
            }
            
            for component in machine.components:
                component_bom_count = 0
                component_node = {
                    'id': component.id,
                    'name': component.component_name,
                    'code': component.component_name,
                    'description': component.description or '',
                    'type': 'component',
                    'bom_count': 0,
                    'children': []
                }
                
                for equipment in component.equipments:
                    bom_count = int(equipment_bom_counts.get(equipment.id, 0))
                    equipment_node = {
                        'id': equipment.id,
                        'name': equipment.name,
                        'code': equipment.equipment_id,
                        'description': equipment.description or '',
                        'type': 'equipment',
                        'bom_count': bom_count,
                        'status': equipment.status
                    }
                    component_node['children'].append(equipment_node)
                    component_bom_count += bom_count
                
                component_node['bom_count'] = component_bom_count
                machine_node['children'].append(component_node)
                machine_bom_count += component_bom_count
            
            machine_node['bom_count'] = machine_bom_count
            type_node['children'].append(machine_node)
            type_bom_count += machine_bom_count
        
        type_node['bom_count'] = type_bom_count
        tree.append(type_node)
    
    return jsonify(tree)

# 辅助函数
def validate_material_number(material_number):
    """验证物料编号"""
    material_number = str(material_number or '').strip()
    if not material_number:
        return None, 'Material number is required'
    return material_number, None
