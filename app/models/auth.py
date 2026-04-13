from app import db, bcrypt

class Role(db.Model):
    id = db.Column(db.Integer, primary_key=True)
    name = db.Column(db.String(50), unique=True, nullable=False)
    permissions = db.Column(db.JSON, default=dict)
    users = db.relationship('User', backref='role', lazy=True)

class User(db.Model):
    id = db.Column(db.Integer, primary_key=True)
    email = db.Column(db.String(120), unique=True, nullable=False)
    name = db.Column(db.String(120), nullable=True)
    password_hash = db.Column(db.String(128), nullable=False)
    role_id = db.Column(db.Integer, db.ForeignKey('role.id'), nullable=False)
    is_active = db.Column(db.Boolean, default=True)
    manufacturing_unit_id = db.Column(db.Integer, db.ForeignKey('manufacturing_unit.id'), nullable=True)
    hpt_id = db.Column(db.Integer, db.ForeignKey('hpt.id'), nullable=True)
    job_title_id = db.Column(db.Integer, db.ForeignKey('job_title.id'), nullable=True)

    manufacturing_unit = db.relationship('ManufacturingUnit', backref='users', lazy=True)
    hpt = db.relationship('Hpt', backref='users', lazy=True)
    job_title = db.relationship('JobTitle', backref='users', lazy=True)

    @property
    def password(self):
        raise AttributeError('password is not a readable attribute')

    @password.setter
    def password(self, password):
        self.password_hash = bcrypt.generate_password_hash(password).decode('utf-8')

    def check_password(self, password):
        return bcrypt.check_password_hash(self.password_hash, password)
