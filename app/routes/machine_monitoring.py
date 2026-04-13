from flask import Blueprint, render_template, session, redirect, url_for
from app.models import User

# 创建蓝图
bp = Blueprint('machine_monitoring', __name__)

@bp.route('/machine-monitoring')
def machine_monitoring():
    if 'user_id' not in session:
        return redirect(url_for('auth.login'))
    user = User.query.get(session['user_id'])
    if 'masterdata' not in user.role.permissions or 'read' not in user.role.permissions['masterdata']:
        return render_template('forbidden.html', user=user, message='当前账号无权限访问机器状态监控，如需要权限请向 admin 申请。'), 403
    return render_template('machine_monitoring.html', user=user)
