from flask import Blueprint, render_template, redirect, url_for, request, flash
from flask_login import login_required, current_user
from ..models.auth import User
from ..models.base import db

# 创建蓝图
bp = Blueprint('whywhy', __name__)

@bp.route('/whywhy_analysis', methods=['GET'])
def whywhy_analysis():
    """Why-why分析流程"""
    return render_template('whywhy_analysis.html', user=current_user)