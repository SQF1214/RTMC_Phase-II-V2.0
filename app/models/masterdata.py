from app import db
from app.models.base import equipment_material

class MachineType(db.Model):
    """第一层：机器类型"""
    __tablename__ = 'machine_type'
    id = db.Column(db.Integer, primary_key=True)
    name = db.Column(db.String(100), nullable=False, unique=True)
    description = db.Column(db.Text)
    created_at = db.Column(db.DateTime, default=db.func.current_timestamp())
    updated_at = db.Column(db.DateTime, default=db.func.current_timestamp(), onupdate=db.func.current_timestamp())
    
    # 关联关系
    machines = db.relationship('Machine', backref='machine_type', lazy=True, cascade='all, delete-orphan')

class Machine(db.Model):
    """第二层：机器ID"""
    __tablename__ = 'machine'
    id = db.Column(db.Integer, primary_key=True)
    machine_id = db.Column(db.String(50), nullable=False, unique=True)
    name = db.Column(db.String(100), nullable=False)
    description = db.Column(db.Text)
    machine_type_id = db.Column(db.Integer, db.ForeignKey('machine_type.id'), nullable=False)
    created_at = db.Column(db.DateTime, default=db.func.current_timestamp())
    updated_at = db.Column(db.DateTime, default=db.func.current_timestamp(), onupdate=db.func.current_timestamp())
    
    # 关联关系
    components = db.relationship('MachineComponent', backref='machine', lazy=True, cascade='all, delete-orphan')

class MachineComponent(db.Model):
    """第三层：机器部件"""
    __tablename__ = 'machine_component'
    id = db.Column(db.Integer, primary_key=True)
    component_name = db.Column(db.String(100), nullable=False)
    description = db.Column(db.Text)
    machine_id = db.Column(db.Integer, db.ForeignKey('machine.id'), nullable=False)
    created_at = db.Column(db.DateTime, default=db.func.current_timestamp())
    updated_at = db.Column(db.DateTime, default=db.func.current_timestamp(), onupdate=db.func.current_timestamp())
    
    # 关联关系
    equipments = db.relationship('Equipment', backref='component', lazy=True, cascade='all, delete-orphan')

class Equipment(db.Model):
    """第四层：设备编号"""
    __tablename__ = 'equipment'
    id = db.Column(db.Integer, primary_key=True)
    equipment_id = db.Column(db.String(50), nullable=False, unique=True)
    name = db.Column(db.String(100), nullable=False)
    description = db.Column(db.Text)
    component_id = db.Column(db.Integer, db.ForeignKey('machine_component.id'), nullable=False)
    status = db.Column(db.String(20), default='normal')  # normal, maintenance, fault
    created_at = db.Column(db.DateTime, default=db.func.current_timestamp())
    updated_at = db.Column(db.DateTime, default=db.func.current_timestamp(), onupdate=db.func.current_timestamp())
    materials = db.relationship('Material', secondary=equipment_material, back_populates='equipments', lazy=True)

class MaterialType(db.Model):
    __tablename__ = 'material_type'
    id = db.Column(db.Integer, primary_key=True)
    material_type = db.Column(db.String(100), nullable=False, unique=True)
    created_at = db.Column(db.DateTime, default=db.func.current_timestamp())
    updated_at = db.Column(db.DateTime, default=db.func.current_timestamp(), onupdate=db.func.current_timestamp())
    materials = db.relationship('Material', backref='material_type', lazy=True)

class Material(db.Model):
    __tablename__ = 'material'
    id = db.Column(db.Integer, primary_key=True)
    material_number = db.Column(db.String(100), nullable=False, unique=True)
    material_description = db.Column(db.Text, nullable=False)
    material_type_id = db.Column(db.Integer, db.ForeignKey('material_type.id'), nullable=False)
    created_at = db.Column(db.DateTime, default=db.func.current_timestamp())
    updated_at = db.Column(db.DateTime, default=db.func.current_timestamp(), onupdate=db.func.current_timestamp())
    equipments = db.relationship('Equipment', secondary=equipment_material, back_populates='materials', lazy=True)
