import os

class Config:
    SECRET_KEY = os.urandom(24)
    SESSION_COOKIE_NAME = 'goodyear_web_session'
    SQLALCHEMY_DATABASE_URI = 'sqlite:///goodyear_rtmc.db'
    SQLALCHEMY_TRACK_MODIFICATIONS = False
    SQLALCHEMY_ECHO = True
    TEMPLATES_AUTO_RELOAD = True
    STATIC_FOLDER = 'static'
    TEMPLATES_FOLDER = 'templates'

class DevelopmentConfig(Config):
    DEBUG = True

class ProductionConfig(Config):
    DEBUG = False
    SQLALCHEMY_ECHO = False
