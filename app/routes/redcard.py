from flask import Blueprint, render_template, session, jsonify, request, redirect, url_for
from app import db
from app.models import User, RedCardType, RedCardTypeJobTitle, HptMachineType, RedCardSerialReservation, RedCard, Hpt, JobTitle, MachineType, Machine, MachineComponent, Equipment
from sqlalchemy.exc import IntegrityError
from datetime import datetime
from zoneinfo import ZoneInfo

# 辅助函数
def shanghai_date_iso():
    from datetime import datetime
    from zoneinfo import ZoneInfo
    sh_tz = ZoneInfo('Asia/Shanghai')
    today = datetime.now(sh_tz)
    return today.strftime('%Y-%m-%d')

def redcard_today_meta():
    from datetime import datetime
    from zoneinfo import ZoneInfo
    sh_tz = ZoneInfo('Asia/Shanghai')
    today = datetime.now(sh_tz)
    prefix = f"RC{today.strftime('%Y%m%d')}"
    return {'prefix': prefix, 'report_date': today.strftime('%Y-%m-%d')}

def redcard_next_serial(prefix):
    last = RedCard.query.filter(RedCard.serial_no.like(f"{prefix}%"))\
        .order_by(RedCard.serial_no.desc())\
        .first()
    if last:
        try:
            num = int(last.serial_no.replace(prefix, ''))
            return f"{prefix}{num + 1:04d}"
        except (ValueError, AttributeError):
            pass
    return f"{prefix}0001"

def get_redcard_machine_context(location_type, location_id):
    if location_type == 'machine':
        machine = Machine.query.get(location_id)
        if machine:
            return machine.machine_type_id, machine.machine_id, machine.machine_type.name if machine.machine_type else None
    elif location_type == 'component':
        component = MachineComponent.query.get(location_id)
        if component and component.machine:
            return component.machine.machine_type_id, component.machine.machine_id, component.machine.machine_type.name if component.machine.machine_type else None
    elif location_type == 'equipment':
        equipment = Equipment.query.get(location_id)
        if equipment and equipment.component and equipment.component.machine:
            return equipment.component.machine.machine_type_id, equipment.component.machine.machine_id, equipment.component.machine.machine_type.name if equipment.component.machine.machine_type else None
    return None, None, None

def get_location_label(location_type, location_id):
    if location_type == 'machine':
        machine = Machine.query.get(location_id)
        if machine:
            return machine.name or machine.machine_id
    elif location_type == 'component':
        component = MachineComponent.query.get(location_id)
        if component:
            return component.description or component.component_name
    elif location_type == 'equipment':
        equipment = Equipment.query.get(location_id)
        if equipment:
            return equipment.name or equipment.equipment_id
    return None

# 创建蓝图
bp = Blueprint('redcard', __name__)

@bp.route('/redcard')
@bp.route('/redcard/current')
def redcard():
    if 'user_id' not in session:
        return redirect(url_for('auth.login'))
    user = User.query.get(session['user_id'])
    return render_template('redcard.html', user=user)

@bp.route('/redcard/history')
def redcard_history():
    if 'user_id' not in session:
        return redirect(url_for('auth.login'))
    user = User.query.get(session['user_id'])
    return render_template('redcard_history.html', user=user)

@bp.route('/redcard/masterdata')
def redcard_masterdata():
    if 'user_id' not in session:
        return redirect(url_for('auth.login'))
    user = User.query.get(session['user_id'])
    if 'masterdata' not in user.role.permissions or 'read' not in user.role.permissions['masterdata']:
        return render_template('forbidden.html', user=user, message='当前账号无权限访问红卡流程主数据，如需要权限请向 admin 申请。'), 403
    return render_template('redcard_masterdata.html', user=user)

@bp.route('/api/redcard-types', methods=['GET', 'POST'])
def api_redcard_types():
    if 'user_id' not in session:
        return jsonify({'error': 'Unauthorized'}), 401
    user = User.query.get(session['user_id'])

    if request.method == 'GET':
        wants_all = str(request.args.get('all') or '').strip() == '1'
        can_read_all = 'masterdata' in user.role.permissions and 'read' in user.role.permissions['masterdata']
        query = RedCardType.query
        if not (wants_all and can_read_all):
            query = query.filter_by(is_active=True)
        types = query.order_by(RedCardType.sort_order.asc(), RedCardType.name.asc()).all()
        return jsonify([{
            'id': t.id,
            'name': t.name,
            'sort_order': t.sort_order,
            'is_active': t.is_active
        } for t in types])

    if 'masterdata' not in user.role.permissions or 'create' not in user.role.permissions['masterdata']:
        return jsonify({'error': 'Forbidden'}), 403
    data = request.json or {}
    name = str(data.get('name') or '').strip()
    if not name:
        return jsonify({'error': 'Name is required'}), 400
    sort_order = data.get('sort_order', 0)
    is_active = bool(data.get('is_active', True))
    try:
        sort_order = int(sort_order)
    except (TypeError, ValueError):
        return jsonify({'error': 'Invalid sort order'}), 400

    item = RedCardType(name=name, sort_order=sort_order, is_active=is_active)
    db.session.add(item)
    try:
        db.session.commit()
    except IntegrityError:
        db.session.rollback()
        return jsonify({'error': 'Name already exists'}), 409
    return jsonify({'id': item.id, 'name': item.name, 'sort_order': item.sort_order, 'is_active': item.is_active}), 201

@bp.route('/api/redcard-types/<int:type_id>', methods=['GET', 'PUT', 'DELETE'])
def api_redcard_type(type_id):
    if 'user_id' not in session:
        return jsonify({'error': 'Unauthorized'}), 401
    user = User.query.get(session['user_id'])

    item = RedCardType.query.get(type_id)
    if not item:
        return jsonify({'error': 'Not found'}), 404

    if request.method == 'GET':
        if not item.is_active:
            can_read_all = 'masterdata' in user.role.permissions and 'read' in user.role.permissions['masterdata']
            if not can_read_all:
                return jsonify({'error': 'Not found'}), 404
        return jsonify({'id': item.id, 'name': item.name, 'sort_order': item.sort_order, 'is_active': item.is_active})

    if request.method == 'DELETE':
        if 'masterdata' not in user.role.permissions or 'delete' not in user.role.permissions['masterdata']:
            return jsonify({'error': 'Forbidden'}), 403
        in_use = RedCard.query.filter_by(card_type=item.name).first()
        if in_use:
            return jsonify({'error': 'Type is in use, please disable it instead'}), 400
        db.session.delete(item)
        db.session.commit()
        return jsonify({'message': 'Deleted'}), 200

    if 'masterdata' not in user.role.permissions or 'update' not in user.role.permissions['masterdata']:
        return jsonify({'error': 'Forbidden'}), 403
    data = request.json or {}

    name = data.get('name')
    if name is not None:
        name = str(name or '').strip()
        if not name:
            return jsonify({'error': 'Name is required'}), 400
        if name != item.name:
            in_use = RedCard.query.filter_by(card_type=item.name).first()
            if in_use:
                return jsonify({'error': 'Type is in use, rename is not allowed'}), 400
            item.name = name

    if 'sort_order' in data:
        try:
            item.sort_order = int(data.get('sort_order'))
        except (TypeError, ValueError):
            return jsonify({'error': 'Invalid sort order'}), 400

    if 'is_active' in data:
        item.is_active = bool(data.get('is_active'))

    try:
        db.session.commit()
    except IntegrityError:
        db.session.rollback()
        return jsonify({'error': 'Name already exists'}), 409
    return jsonify({'id': item.id, 'name': item.name, 'sort_order': item.sort_order, 'is_active': item.is_active}), 200

@bp.route('/api/redcard-type-job-titles', methods=['GET', 'POST'])
def api_redcard_type_job_titles():
    if 'user_id' not in session:
        return jsonify({'error': 'Unauthorized'}), 401
    user = User.query.get(session['user_id'])

    if request.method == 'GET':
        can_read = 'masterdata' in user.role.permissions and 'read' in user.role.permissions['masterdata']
        if not can_read:
            return jsonify({'error': 'Forbidden'}), 403
        rows = (
            db.session.query(RedCardTypeJobTitle, RedCardType, JobTitle)
            .join(RedCardType, RedCardType.id == RedCardTypeJobTitle.red_card_type_id)
            .join(JobTitle, JobTitle.id == RedCardTypeJobTitle.job_title_id)
            .order_by(RedCardType.sort_order.asc(), RedCardType.name.asc(), JobTitle.title.asc())
            .all()
        )
        return jsonify([{
            'id': m.id,
            'red_card_type_id': t.id,
            'red_card_type_name': t.name,
            'job_title_id': j.id,
            'job_title_name': j.title
        } for (m, t, j) in rows])

    if 'masterdata' not in user.role.permissions or 'create' not in user.role.permissions['masterdata']:
        return jsonify({'error': 'Forbidden'}), 403

    data = request.json or {}
    red_card_type_id = data.get('red_card_type_id')
    job_title_id = data.get('job_title_id')
    try:
        red_card_type_id = int(red_card_type_id)
        job_title_id = int(job_title_id)
    except (TypeError, ValueError):
        return jsonify({'error': 'Invalid ids'}), 400

    if not RedCardType.query.get(red_card_type_id):
        return jsonify({'error': 'Invalid red card type'}), 400
    if not JobTitle.query.get(job_title_id):
        return jsonify({'error': 'Invalid job title'}), 400

    item = RedCardTypeJobTitle(red_card_type_id=red_card_type_id, job_title_id=job_title_id)
    db.session.add(item)
    try:
        db.session.commit()
    except IntegrityError:
        db.session.rollback()
        return jsonify({'error': 'Mapping already exists'}), 409
    return jsonify({'id': item.id}), 201

@bp.route('/api/redcard-type-job-titles/<int:mapping_id>', methods=['DELETE'])
def api_redcard_type_job_title(mapping_id):
    if 'user_id' not in session:
        return jsonify({'error': 'Unauthorized'}), 401
    user = User.query.get(session['user_id'])
    if 'masterdata' not in user.role.permissions or 'delete' not in user.role.permissions['masterdata']:
        return jsonify({'error': 'Forbidden'}), 403

    item = RedCardTypeJobTitle.query.get(mapping_id)
    if not item:
        return jsonify({'error': 'Not found'}), 404
    db.session.delete(item)
    db.session.commit()
    return jsonify({'message': 'Deleted'}), 200

@bp.route('/api/hpt-machine-types', methods=['GET', 'POST'])
def api_hpt_machine_types():
    if 'user_id' not in session:
        return jsonify({'error': 'Unauthorized'}), 401
    user = User.query.get(session['user_id'])

    if request.method == 'GET':
        can_read = 'masterdata' in user.role.permissions and 'read' in user.role.permissions['masterdata']
        if not can_read:
            return jsonify({'error': 'Forbidden'}), 403
        rows = (
            db.session.query(HptMachineType, Hpt, MachineType)
            .join(Hpt, Hpt.id == HptMachineType.hpt_id)
            .join(MachineType, MachineType.id == HptMachineType.machine_type_id)
            .order_by(Hpt.name.asc(), MachineType.name.asc())
            .all()
        )
        return jsonify([{
            'id': m.id,
            'hpt_id': h.id,
            'hpt_name': h.name,
            'machine_type_id': mt.id,
            'machine_type_name': mt.name
        } for (m, h, mt) in rows])

    if 'masterdata' not in user.role.permissions or 'create' not in user.role.permissions['masterdata']:
        return jsonify({'error': 'Forbidden'}), 403

    data = request.json or {}
    hpt_id = data.get('hpt_id')
    machine_type_id = data.get('machine_type_id')
    try:
        hpt_id = int(hpt_id)
        machine_type_id = int(machine_type_id)
    except (TypeError, ValueError):
        return jsonify({'error': 'Invalid ids'}), 400

    if not Hpt.query.get(hpt_id):
        return jsonify({'error': 'Invalid hpt'}), 400
    if not MachineType.query.get(machine_type_id):
        return jsonify({'error': 'Invalid machine type'}), 400

    item = HptMachineType(hpt_id=hpt_id, machine_type_id=machine_type_id)
    db.session.add(item)
    try:
        db.session.commit()
    except IntegrityError:
        db.session.rollback()
        return jsonify({'error': 'Mapping already exists'}), 409
    return jsonify({'id': item.id}), 201

@bp.route('/api/hpt-machine-types/<int:mapping_id>', methods=['DELETE'])
def api_hpt_machine_type(mapping_id):
    if 'user_id' not in session:
        return jsonify({'error': 'Unauthorized'}), 401
    user = User.query.get(session['user_id'])
    if 'masterdata' not in user.role.permissions or 'delete' not in user.role.permissions['masterdata']:
        return jsonify({'error': 'Forbidden'}), 403

    item = HptMachineType.query.get(mapping_id)
    if not item:
        return jsonify({'error': 'Not found'}), 404
    db.session.delete(item)
    db.session.commit()
    return jsonify({'message': 'Deleted'}), 200

@bp.route('/api/redcards/next-meta', methods=['GET'])
def api_redcards_next_meta():
    if 'user_id' not in session:
        return jsonify({'error': 'Unauthorized'}), 401
    meta = redcard_today_meta()
    serial_no = redcard_next_serial(meta['prefix'])
    return jsonify({'serial_no': serial_no, 'report_date': meta['report_date']})

@bp.route('/api/redcards/stats', methods=['GET'])
def api_redcards_stats():
    if 'user_id' not in session:
        return jsonify({'error': 'Unauthorized'}), 401
    user = User.query.get(session['user_id'])

    mode = str(request.args.get('mode') or 'all').strip().lower()
    my_drafts = RedCard.query.filter_by(creator_id=user.id, is_public=False).count()

    from datetime import datetime
    from zoneinfo import ZoneInfo
    sh_tz = ZoneInfo('Asia/Shanghai')
    utc_tz = ZoneInfo('UTC')
    today_date = datetime.now(sh_tz).date()
    mtd_date = today_date.replace(day=1)

    if mode == 'tasks':
        creator_completed_cards = RedCard.query.filter_by(is_public=True, status='completed', creator_id=user.id).all()
        creator_completed = len(creator_completed_cards)
        if not user.hpt_id or not user.job_title_id:
            return jsonify({
                'my_drafts': my_drafts,
                'unprocessed': 0,
                'in_progress': 0,
                'completed': creator_completed,
                'verified_closed': 0,
                'verified_closed_today': 0,
                'verified_closed_mtd': 0,
                'my_pending_verify': creator_completed,
                'tasks_todo_count': min(creator_completed, 999999),
                'total': creator_completed
            })

        type_map = {}
        for t, jt_id in db.session.query(RedCardType.name, RedCardTypeJobTitle.job_title_id).join(
            RedCardTypeJobTitle, RedCardTypeJobTitle.red_card_type_id == RedCardType.id
        ).all():
            type_map.setdefault(t, set()).add(jt_id)

        mt_map = {}
        for mt_id, hpt_id in db.session.query(HptMachineType.machine_type_id, HptMachineType.hpt_id).all():
            mt_map.setdefault(mt_id, set()).add(hpt_id)

        base_cards = RedCard.query.filter_by(is_public=True).all()
        filtered = []
        for c in base_cards:
            if c.status == 'completed':
                continue
            if not c.card_type:
                continue
            job_ids = type_map.get(c.card_type)
            if not job_ids or user.job_title_id not in job_ids:
                continue
            mt_id, _, _ = get_redcard_machine_context(c.location_type, c.location_id)
            hpt_ids = mt_map.get(mt_id)
            if not hpt_ids or user.hpt_id not in hpt_ids:
                continue
            filtered.append(c)

        unprocessed = sum(1 for c in filtered if c.status == 'unprocessed')
        in_progress = sum(1 for c in filtered if c.status == 'in_progress')
        completed = creator_completed
        verified_cards = [c for c in filtered if c.status == 'verified_closed']
        verified_closed = len(verified_cards)

        verified_closed_today = 0
        verified_closed_mtd = 0
        for card in verified_cards:
            if not card.verified_at:
                continue
            dt = card.verified_at
            if dt.tzinfo is None:
                dt = dt.replace(tzinfo=utc_tz)
            card_date = dt.astimezone(sh_tz).date()
            if card_date == today_date:
                verified_closed_today += 1
            if mtd_date <= card_date <= today_date:
                verified_closed_mtd += 1

        total = len(filtered) + creator_completed
        my_pending_verify = creator_completed
        tasks_todo_count = unprocessed + in_progress + completed
    else:
        base = RedCard.query.filter_by(is_public=True)
        if mode == 'mine':
            base = base.filter_by(creator_id=user.id)

        unprocessed = base.filter_by(status='unprocessed').count()
        in_progress = base.filter_by(status='in_progress').count()
        completed = base.filter_by(status='completed').count()

        verified_base = base.filter_by(status='verified_closed')
        verified_closed = verified_base.count()
        verified_closed_today = 0
        verified_closed_mtd = 0
        for card in verified_base.all():
            if not card.verified_at:
                continue
            dt = card.verified_at
            if dt.tzinfo is None:
                dt = dt.replace(tzinfo=utc_tz)
            card_date = dt.astimezone(sh_tz).date()
            if card_date == today_date:
                verified_closed_today += 1
            if mtd_date <= card_date <= today_date:
                verified_closed_mtd += 1

        total = unprocessed + in_progress + completed + verified_closed
        my_pending_verify = base.filter_by(status='completed', creator_id=user.id).count()
        tasks_todo_count = min(my_pending_verify, 999999)

    return jsonify({
        'my_drafts': my_drafts,
        'unprocessed': unprocessed,
        'in_progress': in_progress,
        'completed': completed,
        'verified_closed': verified_closed,
        'verified_closed_today': verified_closed_today,
        'verified_closed_mtd': verified_closed_mtd,
        'my_pending_verify': my_pending_verify,
        'tasks_todo_count': tasks_todo_count,
        'total': total
    })

@bp.route('/api/redcards', methods=['GET', 'POST'])
def api_redcards():
    if 'user_id' not in session:
        return jsonify({'error': 'Unauthorized'}), 401
    user = User.query.get(session['user_id'])

    if request.method == 'GET':
        scope = str(request.args.get('scope') or 'pool').strip().lower()
        machine_type_id = request.args.get('machine_type_id')
        machine_id = request.args.get('machine_id')
        card_type = request.args.get('card_type')
        status = request.args.get('status')
        verified_mtd_only = str(request.args.get('verified_mtd_only') or '').strip() == '1'

        base = RedCard.query.filter_by(is_public=True)

        if scope == 'my_tasks':
            creator_completed = RedCard.query.filter_by(is_public=True, status='completed', creator_id=user.id).all()
            if not user.hpt_id or not user.job_title_id:
                cards = creator_completed
            else:
                type_map = {}
                for t, jt_id in db.session.query(RedCardType.name, RedCardTypeJobTitle.job_title_id).join(
                    RedCardTypeJobTitle, RedCardTypeJobTitle.red_card_type_id == RedCardType.id
                ).all():
                    type_map.setdefault(t, set()).add(jt_id)

                mt_map = {}
                for mt_id, hpt_id in db.session.query(HptMachineType.machine_type_id, HptMachineType.hpt_id).all():
                    mt_map.setdefault(mt_id, set()).add(hpt_id)

                task_cards = []
                for c in RedCard.query.filter_by(is_public=True).all():
                    if c.status == 'completed':
                        if c.creator_id == user.id:
                            task_cards.append(c)
                        continue
                    if not c.card_type:
                        continue
                    job_ids = type_map.get(c.card_type)
                    if not job_ids or user.job_title_id not in job_ids:
                        continue
                    mt_id, _, _ = get_redcard_machine_context(c.location_type, c.location_id)
                    hpt_ids = mt_map.get(mt_id)
                    if not hpt_ids or user.hpt_id not in hpt_ids:
                        continue
                    task_cards.append(c)
                cards = task_cards
        elif scope == 'my_all':
            cards = RedCard.query.filter_by(is_public=True, creator_id=user.id).all()
        elif scope == 'my_handled':
            cards = RedCard.query.filter_by(is_public=True, handler_name=user.name).all()
        else:
            cards = base.all()

        if machine_type_id:
            filtered = []
            for c in cards:
                mt_id, _, _ = get_redcard_machine_context(c.location_type, c.location_id)
                if str(mt_id) == str(machine_type_id):
                    filtered.append(c)
            cards = filtered

        if machine_id:
            filtered = []
            for c in cards:
                _, m_id, _ = get_redcard_machine_context(c.location_type, c.location_id)
                if str(m_id) == str(machine_id):
                    filtered.append(c)
            cards = filtered

        if card_type:
            cards = [c for c in cards if c.card_type == card_type]

        if status:
            status_list = [s.strip() for s in status.split(',')]
            filtered = []
            for c in cards:
                if c.status in status_list:
                    if c.status == 'verified_closed' and verified_mtd_only:
                        from datetime import datetime
                        from zoneinfo import ZoneInfo
                        sh_tz = ZoneInfo('Asia/Shanghai')
                        utc_tz = ZoneInfo('UTC')
                        mtd_date = datetime.now(sh_tz).date().replace(day=1)
                        if c.verified_at:
                            dt = c.verified_at
                            if dt.tzinfo is None:
                                dt = dt.replace(tzinfo=utc_tz)
                            card_date = dt.astimezone(sh_tz).date()
                            if mtd_date <= card_date:
                                filtered.append(c)
                    else:
                        filtered.append(c)
            cards = filtered

        cards.sort(key=lambda x: x.submitted_at or x.created_at, reverse=True)

        return jsonify([{
            'id': c.id,
            'serial_no': c.serial_no,
            'report_date': c.report_date,
            'reporter_name': c.reporter_name,
            'shift': c.shift,
            'card_type': c.card_type,
            'location_type': c.location_type,
            'location_id': c.location_id,
            'location_label': c.location_label,
            'problem_description': c.problem_description,
            'improvement_suggestion': c.improvement_suggestion,
            'handler_name': c.handler_name,
            'temporary_measures': c.temporary_measures,
            'corrective_measures': c.corrective_measures,
            'expected_completion_date': c.expected_completion_date,
            'countermeasure_level': c.countermeasure_level,
            'completion_time': c.completion_time,
            'status': c.status,
            'created_at': c.created_at.isoformat() if c.created_at else None,
            'submitted_at': c.submitted_at.isoformat() if c.submitted_at else None,
            'processing_started_at': c.processing_started_at.isoformat() if c.processing_started_at else None,
            'completed_at': c.completed_at.isoformat() if c.completed_at else None,
            'verified_at': c.verified_at.isoformat() if c.verified_at else None,
            'creator_id': c.creator_id,
            'creator_email': c.creator.email if c.creator else None,
            'machine_type_name': get_redcard_machine_context(c.location_type, c.location_id)[2],
            'machine_id': get_redcard_machine_context(c.location_type, c.location_id)[1]
        } for c in cards])

    elif request.method == 'POST':
        data = request.json or {}
        action = str(data.get('action') or '').strip().lower()

        if action == 'submit':
            serial_no = str(data.get('serial_no') or '').strip()
            reporter_name = str(data.get('reporter_name') or '').strip()
            shift = str(data.get('shift') or '').strip()
            card_type = str(data.get('card_type') or '').strip()
            location_type = str(data.get('location_type') or '').strip()
            location_id = data.get('location_id')
            problem_description = str(data.get('problem_description') or '').strip()
            improvement_suggestion = str(data.get('improvement_suggestion') or '').strip()

            if not serial_no or not reporter_name or not shift or not card_type or not location_type or not location_id or not problem_description:
                return jsonify({'error': 'Missing required fields'}), 400

            try:
                location_id = int(location_id)
            except (TypeError, ValueError):
                return jsonify({'error': 'Invalid location_id'}), 400

            location_label = get_location_label(location_type, location_id)
            if not location_label:
                return jsonify({'error': 'Invalid location'}), 400

            card = RedCard(
                serial_no=serial_no,
                report_date=shanghai_date_iso(),
                reporter_name=reporter_name,
                shift=shift,
                card_type=card_type,
                location_type=location_type,
                location_id=location_id,
                location_label=location_label,
                problem_description=problem_description,
                improvement_suggestion=improvement_suggestion,
                creator_id=user.id,
                creator_email=user.email,
                is_public=True,
                status='unprocessed',
                urgency='medium'
            )
            db.session.add(card)
            db.session.commit()

            return jsonify({'id': card.id, 'serial_no': card.serial_no}), 201

        else:
            return jsonify({'error': 'Invalid action'}), 400

@bp.route('/api/redcards/<int:card_id>', methods=['GET', 'PUT', 'DELETE'])
def api_redcard(card_id):
    if 'user_id' not in session:
        return jsonify({'error': 'Unauthorized'}), 401
    user = User.query.get(session['user_id'])

    card = RedCard.query.get(card_id)
    if not card:
        return jsonify({'error': 'Not found'}), 404

    if request.method == 'GET':
        return jsonify({
            'id': card.id,
            'serial_no': card.serial_no,
            'report_date': card.report_date,
            'reporter_name': card.reporter_name,
            'shift': card.shift,
            'card_type': card.card_type,
            'location_type': card.location_type,
            'location_id': card.location_id,
            'location_label': card.location_label,
            'problem_description': card.problem_description,
            'improvement_suggestion': card.improvement_suggestion,
            'handler_name': card.handler_name,
            'temporary_measures': card.temporary_measures,
            'corrective_measures': card.corrective_measures,
            'expected_completion_date': card.expected_completion_date,
            'countermeasure_level': card.countermeasure_level,
            'completion_time': card.completion_time,
            'status': card.status,
            'created_at': card.created_at.isoformat() if card.created_at else None,
            'submitted_at': card.submitted_at.isoformat() if card.submitted_at else None,
            'processing_started_at': card.processing_started_at.isoformat() if card.processing_started_at else None,
            'completed_at': card.completed_at.isoformat() if card.completed_at else None,
            'verified_at': card.verified_at.isoformat() if card.verified_at else None,
            'creator_id': card.creator_id,
            'creator_email': card.creator.email if card.creator else None,
            'is_public': card.is_public
        })

    elif request.method == 'PUT':
        data = request.json or {}
        status = data.get('status')

        if status:
            if status == 'in_progress':
                card.status = 'in_progress'
                card.processing_started_at = datetime.utcnow()
                if 'handler_name' in data:
                    card.handler_name = str(data.get('handler_name') or '').strip()
                if 'temporary_measures' in data:
                    card.temporary_measures = str(data.get('temporary_measures') or '').strip()
                if 'corrective_measures' in data:
                    card.corrective_measures = str(data.get('corrective_measures') or '').strip()
                if 'expected_completion_date' in data:
                    card.expected_completion_date = str(data.get('expected_completion_date') or '').strip()
                if 'countermeasure_level' in data:
                    card.countermeasure_level = str(data.get('countermeasure_level') or '').strip()
            elif status == 'completed':
                card.status = 'completed'
                card.completed_at = datetime.utcnow()
                if 'completion_time' in data:
                    card.completion_time = str(data.get('completion_time') or '').strip()
            elif status == 'verified_closed':
                if card.creator_id != user.id:
                    return jsonify({'error': 'Only creator can verify close'}), 403
                card.status = 'verified_closed'
                card.verified_at = datetime.utcnow()
            else:
                return jsonify({'error': 'Invalid status'}), 400
        else:
            if 'problem_description' in data:
                card.problem_description = str(data.get('problem_description') or '').strip()
            if 'improvement_suggestion' in data:
                card.improvement_suggestion = str(data.get('improvement_suggestion') or '').strip()

        db.session.commit()
        return jsonify({'id': card.id, 'status': card.status})

    elif request.method == 'DELETE':
        if 'redcards' not in user.role.permissions or 'delete' not in user.role.permissions['redcards']:
            return jsonify({'error': 'Forbidden'}), 403
        db.session.delete(card)
        db.session.commit()
        return jsonify({'message': 'Deleted'}), 200

@bp.route('/api/redcards/history/analytics', methods=['GET'])
def api_redcards_history_analytics():
    if 'user_id' not in session:
        return jsonify({'error': 'Unauthorized'}), 401
    user = User.query.get(session['user_id'])

    # 获取参数
    report = str(request.args.get('report') or 'trend_line').strip()
    metric = str(request.args.get('metric') or 'count').strip()
    time_field = str(request.args.get('time_field') or 'verified_at').strip()
    grain = str(request.args.get('grain') or 'day').strip()
    group_by = str(request.args.get('group_by') or 'card_type').strip()
    start = request.args.get('start')
    end = request.args.get('end')
    top_n = request.args.get('top_n', 10, type=int)
    machine_type_id = request.args.get('machine_type_id')
    machine_id = request.args.get('machine_id')

    # 构建查询
    from datetime import datetime, timedelta
    from zoneinfo import ZoneInfo
    sh_tz = ZoneInfo('Asia/Shanghai')
    utc_tz = ZoneInfo('UTC')

    base = RedCard.query.filter_by(is_public=True, status='verified_closed')

    # 时间过滤
    if start:
        try:
            start_date = datetime.fromisoformat(start).replace(tzinfo=sh_tz)
            base = base.filter(RedCard.verified_at >= start_date.astimezone(utc_tz))
        except:
            pass
    if end:
        try:
            end_date = datetime.fromisoformat(end).replace(tzinfo=sh_tz)
            end_date = end_date + timedelta(days=1)  # 包含结束日期
            base = base.filter(RedCard.verified_at < end_date.astimezone(utc_tz))
        except:
            pass

    # 机器过滤
    if machine_type_id:
        filtered = []
        for c in base.all():
            mt_id, _, _ = get_redcard_machine_context(c.location_type, c.location_id)
            if str(mt_id) == str(machine_type_id):
                filtered.append(c)
        base = db.session.query(RedCard).filter(RedCard.id.in_([c.id for c in filtered]))

    if machine_id:
        filtered = []
        for c in base.all():
            _, m_id, _ = get_redcard_machine_context(c.location_type, c.location_id)
            if str(m_id) == str(machine_id):
                filtered.append(c)
        base = db.session.query(RedCard).filter(RedCard.id.in_([c.id for c in filtered]))

    # 获取所有符合条件的红卡
    cards = base.all()

    # 处理趋势报表
    if report.startswith('trend'):
        # 按时间聚合
        time_data = {}
        for card in cards:
            if not card.verified_at:
                continue
            dt = card.verified_at
            if dt.tzinfo is None:
                dt = dt.replace(tzinfo=utc_tz)
            dt_sh = dt.astimezone(sh_tz)

            if grain == 'day':
                key = dt_sh.strftime('%Y-%m-%d')
            elif grain == 'week':
                # 按周聚合，使用周的开始日期
                week_start = dt_sh - timedelta(days=dt_sh.weekday())
                key = week_start.strftime('%Y-%m-%d')
            else:  # month
                key = dt_sh.strftime('%Y-%m')

            if key not in time_data:
                time_data[key] = 0
            time_data[key] += 1

        # 排序并格式化结果
        sorted_keys = sorted(time_data.keys())
        labels = sorted_keys
        values = [time_data[k] for k in sorted_keys]

        return jsonify({
            'kind': 'time',
            'labels': labels,
            'values': values,
            'unit': ''
        })

    # 处理分类报表
    else:
        category_data = {}
        for card in cards:
            if group_by == 'card_type':
                key = card.card_type or '未分类'
            elif group_by == 'machine_type':
                _, _, mt_name = get_redcard_machine_context(card.location_type, card.location_id)
                key = mt_name or '未分类'
            elif group_by == 'handler_name':
                key = card.handler_name or '未分配'
            elif group_by == 'shift':
                key = card.shift or '未设置'
            else:
                key = '其他'

            if key not in category_data:
                category_data[key] = 0
            category_data[key] += 1

        # 排序并取Top N
        sorted_items = sorted(category_data.items(), key=lambda x: x[1], reverse=True)[:top_n]
        items = [{'name': k, 'value': v} for k, v in sorted_items]

        return jsonify({
            'kind': 'category',
            'items': items
        })
