from flask import Blueprint, render_template, session, jsonify, request, redirect, url_for
from app import db
from app.models import User, Role, ManufacturingUnit, Hpt, JobTitle

# 创建蓝图
bp = Blueprint('users', __name__)

@bp.route('/users')
def users():
    if 'user_id' not in session:
        return redirect(url_for('auth.login'))
    user = User.query.get(session['user_id'])
    if 'users' not in user.role.permissions or 'read' not in user.role.permissions['users']:
        return render_template('forbidden.html', user=user, message='当前账号无权限访问人员管理，如需要权限请向 admin 申请。'), 403
    users_list = User.query.all()
    roles = Role.query.all()
    return render_template('users.html', user=user, users=users_list, roles=roles)

@bp.route('/api/me')
def api_me():
    if 'user_id' not in session:
        return jsonify({'error': 'Unauthorized'}), 401
    user = User.query.get(session['user_id'])
    return jsonify({
        'id': user.id,
        'email': user.email,
        'name': user.name,
        'role': user.role.name,
        'permissions': user.role.permissions or {},
        'allowed_tabs': ['users', 'roles', 'mus', 'hpts', 'job_titles']
    })

@bp.route('/api/users', methods=['GET', 'POST'])
def api_users():
    if 'user_id' not in session:
        return jsonify({'error': 'Unauthorized'}), 401
    user = User.query.get(session['user_id'])
    if 'users' not in user.role.permissions:
        return jsonify({'error': 'Forbidden'}), 403

    if request.method == 'GET':
        if 'read' not in user.role.permissions['users']:
            return jsonify({'error': 'Forbidden'}), 403
        users_list = User.query.all()
        return jsonify([{
            'id': u.id,
            'name': u.name,
            'email': u.email,
            'role': u.role.name,
            'is_active': u.is_active,
            'manufacturing_unit_id': u.manufacturing_unit_id,
            'manufacturing_unit': u.manufacturing_unit.mu if u.manufacturing_unit else None,
            'hpt_id': u.hpt_id,
            'hpt': u.hpt.name if u.hpt else None,
            'job_title_id': u.job_title_id,
            'job_title': u.job_title.title if u.job_title else None
        } for u in users_list])

    elif request.method == 'POST':
        if 'create' not in user.role.permissions['users']:
            return jsonify({'error': 'Forbidden'}), 403
        data = request.json
        if not data or 'email' not in data or 'password' not in data or 'role' not in data:
            return jsonify({'error': 'Invalid data'}), 400
        role = Role.query.filter_by(name=data['role']).first()
        if not role:
            return jsonify({'error': 'Invalid role'}), 400
        manufacturing_unit_id = data.get('manufacturing_unit_id')
        hpt_id = data.get('hpt_id')
        job_title_id = data.get('job_title_id')
        if manufacturing_unit_id and not ManufacturingUnit.query.get(manufacturing_unit_id):
            return jsonify({'error': 'Invalid manufacturing unit'}), 400
        if hpt_id and not Hpt.query.get(hpt_id):
            return jsonify({'error': 'Invalid hpt'}), 400
        if job_title_id and not JobTitle.query.get(job_title_id):
            return jsonify({'error': 'Invalid job title'}), 400
        new_user = User(
            name=str(data.get('name') or '').strip() or None,
            email=data['email'],
            role_id=role.id,
            is_active=data.get('is_active', True),
            manufacturing_unit_id=manufacturing_unit_id,
            hpt_id=hpt_id,
            job_title_id=job_title_id
        )
        new_user.password = data['password']
        db.session.add(new_user)
        db.session.commit()
        return jsonify({
            'id': new_user.id,
            'name': new_user.name,
            'email': new_user.email,
            'role': new_user.role.name,
            'is_active': new_user.is_active,
            'manufacturing_unit_id': new_user.manufacturing_unit_id,
            'manufacturing_unit': new_user.manufacturing_unit.mu if new_user.manufacturing_unit else None,
            'hpt_id': new_user.hpt_id,
            'hpt': new_user.hpt.name if new_user.hpt else None,
            'job_title_id': new_user.job_title_id,
            'job_title': new_user.job_title.title if new_user.job_title else None
        }), 201

@bp.route('/api/users/<int:user_id>', methods=['GET', 'PUT', 'DELETE'])
def api_user(user_id):
    if 'user_id' not in session:
        return jsonify({'error': 'Unauthorized'}), 401
    user = User.query.get(session['user_id'])
    if 'users' not in user.role.permissions:
        return jsonify({'error': 'Forbidden'}), 403

    target_user = User.query.get(user_id)
    if not target_user:
        return jsonify({'error': 'User not found'}), 404

    if request.method == 'GET':
        if 'read' not in user.role.permissions['users']:
            return jsonify({'error': 'Forbidden'}), 403
        return jsonify({
            'id': target_user.id,
            'name': target_user.name,
            'email': target_user.email,
            'role': target_user.role.name,
            'is_active': target_user.is_active,
            'manufacturing_unit_id': target_user.manufacturing_unit_id,
            'hpt_id': target_user.hpt_id,
            'job_title_id': target_user.job_title_id
        })

    if request.method == 'PUT':
        if 'update' not in user.role.permissions['users']:
            return jsonify({'error': 'Forbidden'}), 403
        data = request.json
        if 'email' in data:
            target_user.email = data['email']
        if 'name' in data:
            target_user.name = str(data.get('name') or '').strip() or None
        if 'password' in data:
            target_user.password = data['password']
        if 'role' in data:
            role = Role.query.filter_by(name=data['role']).first()
            if role:
                target_user.role_id = role.id
        if 'is_active' in data:
            target_user.is_active = data['is_active']
        if 'manufacturing_unit_id' in data:
            mu_id = data.get('manufacturing_unit_id')
            if mu_id and not ManufacturingUnit.query.get(mu_id):
                return jsonify({'error': 'Invalid manufacturing unit'}), 400
            target_user.manufacturing_unit_id = mu_id
        if 'hpt_id' in data:
            hpt_id = data.get('hpt_id')
            if hpt_id and not Hpt.query.get(hpt_id):
                return jsonify({'error': 'Invalid hpt'}), 400
            target_user.hpt_id = hpt_id
        if 'job_title_id' in data:
            title_id = data.get('job_title_id')
            if title_id and not JobTitle.query.get(title_id):
                return jsonify({'error': 'Invalid job title'}), 400
            target_user.job_title_id = title_id
        db.session.commit()
        return jsonify({
            'id': target_user.id,
            'name': target_user.name,
            'email': target_user.email,
            'role': target_user.role.name,
            'is_active': target_user.is_active,
            'manufacturing_unit_id': target_user.manufacturing_unit_id,
            'manufacturing_unit': target_user.manufacturing_unit.mu if target_user.manufacturing_unit else None,
            'hpt_id': target_user.hpt_id,
            'hpt': target_user.hpt.name if target_user.hpt else None,
            'job_title_id': target_user.job_title_id,
            'job_title': target_user.job_title.title if target_user.job_title else None
        })

    elif request.method == 'DELETE':
        if 'delete' not in user.role.permissions['users']:
            return jsonify({'error': 'Forbidden'}), 403
        db.session.delete(target_user)
        db.session.commit()
        return jsonify({'message': 'User deleted'}), 200

@bp.route('/api/roles', methods=['GET', 'POST'])
def api_roles():
    if 'user_id' not in session:
        return jsonify({'error': 'Unauthorized'}), 401
    user = User.query.get(session['user_id'])
    if 'roles' not in user.role.permissions:
        return jsonify({'error': 'Forbidden'}), 403

    if request.method == 'GET':
        if 'read' not in user.role.permissions['roles']:
            return jsonify({'error': 'Forbidden'}), 403
        roles_list = Role.query.all()
        return jsonify([{
            'id': r.id,
            'name': r.name,
            'permissions': r.permissions
        } for r in roles_list])

    elif request.method == 'POST':
        if 'create' not in user.role.permissions['roles']:
            return jsonify({'error': 'Forbidden'}), 403
        data = request.json
        if not data or 'name' not in data:
            return jsonify({'error': 'Invalid data'}), 400
        new_role = Role(name=data['name'], permissions=data.get('permissions', {}))
        db.session.add(new_role)
        db.session.commit()
        return jsonify({
            'id': new_role.id,
            'name': new_role.name,
            'permissions': new_role.permissions
        }), 201

@bp.route('/api/roles/<int:role_id>', methods=['GET', 'PUT', 'DELETE'])
def api_role(role_id):
    if 'user_id' not in session:
        return jsonify({'error': 'Unauthorized'}), 401
    user = User.query.get(session['user_id'])
    if 'roles' not in user.role.permissions:
        return jsonify({'error': 'Forbidden'}), 403

    target_role = Role.query.get(role_id)
    if not target_role:
        return jsonify({'error': 'Role not found'}), 404

    if request.method == 'GET':
        if 'read' not in user.role.permissions['roles']:
            return jsonify({'error': 'Forbidden'}), 403
        return jsonify({
            'id': target_role.id,
            'name': target_role.name,
            'permissions': target_role.permissions
        })

    if request.method == 'PUT':
        if 'update' not in user.role.permissions['roles']:
            return jsonify({'error': 'Forbidden'}), 403
        data = request.json
        if 'name' in data:
            target_role.name = data['name']
        if 'permissions' in data:
            target_role.permissions = data['permissions']
        db.session.commit()
        return jsonify({
            'id': target_role.id,
            'name': target_role.name,
            'permissions': target_role.permissions
        })

    elif request.method == 'DELETE':
        if 'delete' not in user.role.permissions['roles']:
            return jsonify({'error': 'Forbidden'}), 403
        # 检查是否有用户使用此角色
        if target_role.users:
            return jsonify({'error': 'Cannot delete role with users'}), 400
        db.session.delete(target_role)
        db.session.commit()
        return jsonify({'message': 'Role deleted'}), 200

@bp.route('/api/manufacturing-units', methods=['GET', 'POST'])
def api_manufacturing_units():
    if 'user_id' not in session:
        return jsonify({'error': 'Unauthorized'}), 401
    user = User.query.get(session['user_id'])
    if 'users' not in user.role.permissions:
        return jsonify({'error': 'Forbidden'}), 403

    if request.method == 'GET':
        if 'read' not in user.role.permissions['users']:
            return jsonify({'error': 'Forbidden'}), 403
        items = ManufacturingUnit.query.order_by(ManufacturingUnit.mu.asc()).all()
        return jsonify([{'id': i.id, 'mu': i.mu} for i in items])

    if request.method == 'POST':
        if 'create' not in user.role.permissions['users']:
            return jsonify({'error': 'Forbidden'}), 403
        data = request.json or {}
        mu = str(data.get('mu', '')).strip()
        if not mu:
            return jsonify({'error': 'Invalid data'}), 400
        if ManufacturingUnit.query.filter_by(mu=mu).first():
            return jsonify({'error': 'MU already exists'}), 400
        item = ManufacturingUnit(mu=mu)
        db.session.add(item)
        db.session.commit()
        return jsonify({'id': item.id, 'mu': item.mu}), 201

@bp.route('/api/manufacturing-units/<int:mu_id>', methods=['GET', 'PUT', 'DELETE'])
def api_manufacturing_unit(mu_id):
    if 'user_id' not in session:
        return jsonify({'error': 'Unauthorized'}), 401
    user = User.query.get(session['user_id'])
    if 'users' not in user.role.permissions:
        return jsonify({'error': 'Forbidden'}), 403

    target = ManufacturingUnit.query.get(mu_id)
    if not target:
        return jsonify({'error': 'MU not found'}), 404

    if request.method == 'GET':
        if 'read' not in user.role.permissions['users']:
            return jsonify({'error': 'Forbidden'}), 403
        return jsonify({'id': target.id, 'mu': target.mu})

    if request.method == 'PUT':
        if 'update' not in user.role.permissions['users']:
            return jsonify({'error': 'Forbidden'}), 403
        data = request.json or {}
        mu = str(data.get('mu', '')).strip()
        if not mu:
            return jsonify({'error': 'Invalid data'}), 400
        existing = ManufacturingUnit.query.filter_by(mu=mu).first()
        if existing and existing.id != target.id:
            return jsonify({'error': 'MU already exists'}), 400
        target.mu = mu
        db.session.commit()
        return jsonify({'id': target.id, 'mu': target.mu})

    if request.method == 'DELETE':
        if 'delete' not in user.role.permissions['users']:
            return jsonify({'error': 'Forbidden'}), 403
        if target.users:
            return jsonify({'error': 'Cannot delete MU with users'}), 400
        db.session.delete(target)
        db.session.commit()
        return jsonify({'message': 'MU deleted'}), 200

@bp.route('/api/hpts', methods=['GET', 'POST'])
def api_hpts():
    if 'user_id' not in session:
        return jsonify({'error': 'Unauthorized'}), 401
    user = User.query.get(session['user_id'])
    if 'users' not in user.role.permissions:
        return jsonify({'error': 'Forbidden'}), 403

    if request.method == 'GET':
        if 'read' not in user.role.permissions['users']:
            return jsonify({'error': 'Forbidden'}), 403
        items = Hpt.query.order_by(Hpt.name.asc()).all()
        return jsonify([{'id': i.id, 'name': i.name} for i in items])

    if request.method == 'POST':
        if 'create' not in user.role.permissions['users']:
            return jsonify({'error': 'Forbidden'}), 403
        data = request.json or {}
        name = str(data.get('name', '')).strip()
        if not name:
            return jsonify({'error': 'Invalid data'}), 400
        if Hpt.query.filter_by(name=name).first():
            return jsonify({'error': 'HPT already exists'}), 400
        item = Hpt(name=name)
        db.session.add(item)
        db.session.commit()
        return jsonify({'id': item.id, 'name': item.name}), 201

@bp.route('/api/hpts/<int:hpt_id>', methods=['GET', 'PUT', 'DELETE'])
def api_hpt(hpt_id):
    if 'user_id' not in session:
        return jsonify({'error': 'Unauthorized'}), 401
    user = User.query.get(session['user_id'])
    if 'users' not in user.role.permissions:
        return jsonify({'error': 'Forbidden'}), 403

    target = Hpt.query.get(hpt_id)
    if not target:
        return jsonify({'error': 'HPT not found'}), 404

    if request.method == 'GET':
        if 'read' not in user.role.permissions['users']:
            return jsonify({'error': 'Forbidden'}), 403
        return jsonify({'id': target.id, 'name': target.name})

    if request.method == 'PUT':
        if 'update' not in user.role.permissions['users']:
            return jsonify({'error': 'Forbidden'}), 403
        data = request.json or {}
        name = str(data.get('name', '')).strip()
        if not name:
            return jsonify({'error': 'Invalid data'}), 400
        existing = Hpt.query.filter_by(name=name).first()
        if existing and existing.id != target.id:
            return jsonify({'error': 'HPT already exists'}), 400
        target.name = name
        db.session.commit()
        return jsonify({'id': target.id, 'name': target.name})

    if request.method == 'DELETE':
        if 'delete' not in user.role.permissions['users']:
            return jsonify({'error': 'Forbidden'}), 403
        if target.users:
            return jsonify({'error': 'Cannot delete HPT with users'}), 400
        db.session.delete(target)
        db.session.commit()
        return jsonify({'message': 'HPT deleted'}), 200

@bp.route('/api/job-titles', methods=['GET', 'POST'])
def api_job_titles():
    if 'user_id' not in session:
        return jsonify({'error': 'Unauthorized'}), 401
    user = User.query.get(session['user_id'])
    if 'users' not in user.role.permissions:
        return jsonify({'error': 'Forbidden'}), 403

    if request.method == 'GET':
        if 'read' not in user.role.permissions['users']:
            return jsonify({'error': 'Forbidden'}), 403
        items = JobTitle.query.order_by(JobTitle.title.asc()).all()
        return jsonify([{'id': i.id, 'title': i.title} for i in items])

    if request.method == 'POST':
        if 'create' not in user.role.permissions['users']:
            return jsonify({'error': 'Forbidden'}), 403
        data = request.json or {}
        title_value = str(data.get('title', '')).strip()
        if not title_value:
            return jsonify({'error': 'Invalid data'}), 400
        if JobTitle.query.filter_by(title=title_value).first():
            return jsonify({'error': 'Job title already exists'}), 400
        item = JobTitle(title=title_value)
        db.session.add(item)
        db.session.commit()
        return jsonify({'id': item.id, 'title': item.title}), 201

@bp.route('/api/job-titles/<int:title_id>', methods=['GET', 'PUT', 'DELETE'])
def api_job_title(title_id):
    if 'user_id' not in session:
        return jsonify({'error': 'Unauthorized'}), 401
    user = User.query.get(session['user_id'])
    if 'users' not in user.role.permissions:
        return jsonify({'error': 'Forbidden'}), 403

    target = JobTitle.query.get(title_id)
    if not target:
        return jsonify({'error': 'Job title not found'}), 404

    if request.method == 'GET':
        if 'read' not in user.role.permissions['users']:
            return jsonify({'error': 'Forbidden'}), 403
        return jsonify({'id': target.id, 'title': target.title})

    if request.method == 'PUT':
        if 'update' not in user.role.permissions['users']:
            return jsonify({'error': 'Forbidden'}), 403
        data = request.json or {}
        title_value = str(data.get('title', '')).strip()
        if not title_value:
            return jsonify({'error': 'Invalid data'}), 400
        existing = JobTitle.query.filter_by(title=title_value).first()
        if existing and existing.id != target.id:
            return jsonify({'error': 'Job title already exists'}), 400
        target.title = title_value
        db.session.commit()
        return jsonify({'id': target.id, 'title': target.title})

    if request.method == 'DELETE':
        if 'delete' not in user.role.permissions['users']:
            return jsonify({'error': 'Forbidden'}), 403
        if target.users:
            return jsonify({'error': 'Cannot delete job title with users'}), 400
        db.session.delete(target)
        db.session.commit()
        return jsonify({'message': 'Job title deleted'}), 200
