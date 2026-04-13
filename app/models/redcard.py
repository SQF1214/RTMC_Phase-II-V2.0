from app import db

class RedCardType(db.Model):
    __tablename__ = 'red_card_type'
    id = db.Column(db.Integer, primary_key=True)
    name = db.Column(db.String(50), nullable=False, unique=True)
    sort_order = db.Column(db.Integer, nullable=False, default=0)
    is_active = db.Column(db.Boolean, nullable=False, default=True)
    created_at = db.Column(db.DateTime, default=db.func.current_timestamp())
    updated_at = db.Column(db.DateTime, default=db.func.current_timestamp(), onupdate=db.func.current_timestamp())

class RedCardTypeJobTitle(db.Model):
    __tablename__ = 'red_card_type_job_title'
    id = db.Column(db.Integer, primary_key=True)
    red_card_type_id = db.Column(db.Integer, db.ForeignKey('red_card_type.id'), nullable=False)
    job_title_id = db.Column(db.Integer, db.ForeignKey('job_title.id'), nullable=False)
    created_at = db.Column(db.DateTime, default=db.func.current_timestamp())
    updated_at = db.Column(db.DateTime, default=db.func.current_timestamp(), onupdate=db.func.current_timestamp())

    __table_args__ = (
        db.UniqueConstraint('red_card_type_id', 'job_title_id', name='uq_red_card_type_job_title'),
    )

class HptMachineType(db.Model):
    __tablename__ = 'hpt_machine_type'
    id = db.Column(db.Integer, primary_key=True)
    hpt_id = db.Column(db.Integer, db.ForeignKey('hpt.id'), nullable=False)
    machine_type_id = db.Column(db.Integer, db.ForeignKey('machine_type.id'), nullable=False)
    created_at = db.Column(db.DateTime, default=db.func.current_timestamp())
    updated_at = db.Column(db.DateTime, default=db.func.current_timestamp(), onupdate=db.func.current_timestamp())

    __table_args__ = (
        db.UniqueConstraint('hpt_id', 'machine_type_id', name='uq_hpt_machine_type'),
    )

class RedCardSerialReservation(db.Model):
    __tablename__ = 'red_card_serial_reservation'
    id = db.Column(db.Integer, primary_key=True)
    serial_no = db.Column(db.String(32), nullable=False, unique=True)
    reserved_at = db.Column(db.DateTime, default=db.func.current_timestamp())

class RedCard(db.Model):
    __tablename__ = 'red_card'
    id = db.Column(db.Integer, primary_key=True)
    serial_no = db.Column(db.String(32), nullable=True)
    report_date = db.Column(db.String(10), nullable=True)
    reporter_name = db.Column(db.String(120), nullable=True)
    shift = db.Column(db.String(10), nullable=True)
    card_type = db.Column(db.String(20), nullable=True)
    handler_name = db.Column(db.String(120), nullable=True)
    temporary_measures = db.Column(db.Text, nullable=True)
    corrective_measures = db.Column(db.Text, nullable=True)
    expected_completion_date = db.Column(db.String(10), nullable=True)
    countermeasure_level = db.Column(db.String(50), nullable=True)
    completion_time = db.Column(db.String(25), nullable=True)
    creator_id = db.Column(db.Integer, db.ForeignKey('user.id'), nullable=False)
    creator_email = db.Column(db.String(120), nullable=False)
    is_public = db.Column(db.Boolean, default=False, nullable=False)
    status = db.Column(db.String(30), nullable=False, default='draft')  # draft|unprocessed|in_progress|completed|verified_closed
    location_type = db.Column(db.String(30), nullable=False)  # machine_type|machine|component|equipment
    location_id = db.Column(db.Integer, nullable=False)
    location_label = db.Column(db.Text, nullable=False)
    problem_description = db.Column(db.Text, nullable=False)
    urgency = db.Column(db.String(10), nullable=False)  # low|medium|high
    improvement_suggestion = db.Column(db.Text, nullable=True)
    last_updated_by = db.Column(db.Integer, db.ForeignKey('user.id'), nullable=True)
    created_at = db.Column(db.DateTime, default=db.func.current_timestamp())
    updated_at = db.Column(db.DateTime, default=db.func.current_timestamp(), onupdate=db.func.current_timestamp())
    submitted_at = db.Column(db.DateTime, nullable=True)
    processing_started_at = db.Column(db.DateTime, nullable=True)
    completed_at = db.Column(db.DateTime, nullable=True)
    verified_at = db.Column(db.DateTime, nullable=True)

    creator = db.relationship('User', foreign_keys=[creator_id], lazy=True)
    updater = db.relationship('User', foreign_keys=[last_updated_by], lazy=True)
