from flask import Blueprint, render_template, request, session, redirect, url_for
from app.models import User

# 创建蓝图
bp = Blueprint('auth', __name__)

@bp.route('/login', methods=['GET', 'POST'])
def login():
    if request.method == 'POST':
        email = request.form['email']
        password = request.form['password']
        user = User.query.filter_by(email=email).first()
        if user and user.check_password(password) and user.is_active:
            session['user_id'] = user.id
            return redirect(url_for('main.index'))
        return render_template('login.html', error='Invalid email or password')
    return render_template('login.html')

@bp.route('/logout')
def logout():
    session.pop('user_id', None)
    return redirect(url_for('auth.login'))
