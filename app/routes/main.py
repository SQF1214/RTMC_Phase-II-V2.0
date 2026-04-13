from flask import Blueprint, render_template, session, redirect, url_for
from app.models import User

# 创建蓝图
bp = Blueprint('main', __name__)

@bp.route('/')
def index():
    if 'user_id' not in session:
        return redirect(url_for('auth.login'))
    user = User.query.get(session['user_id'])
    return render_template('index.html', user=user)
