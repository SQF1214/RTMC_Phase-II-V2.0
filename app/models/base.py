from app import db

# 关联表定义
equipment_material = db.Table(
    'equipment_material',
    db.Column('equipment_id', db.Integer, db.ForeignKey('equipment.id'), primary_key=True),
    db.Column('material_id', db.Integer, db.ForeignKey('material.id'), primary_key=True),
    db.Column('created_at', db.DateTime, default=db.func.current_timestamp(), nullable=False)
)
