from flask import Blueprint, render_template, redirect, url_for, request, flash
from flask_login import login_required, current_user
from ..models.auth import User
from ..models.base import db

# 创建蓝图
bp = Blueprint('re', __name__)

@bp.route('/re_dashboard', methods=['GET'])
def re_dashboard():
    """RE支柱数据看板"""
    return render_template('re_dashboard.html', user=current_user)