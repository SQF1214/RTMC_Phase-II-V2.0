# 项目架构与技术栈规范

## 1. 项目架构

### 1.1 整体架构
- **框架**：Flask Web 框架
- **架构模式**：MVC (Model-View-Controller) 分层架构
- **目录结构**：
  ```
  RTCM PHASE II V2.0/
  ├── app/
  │   ├── config/       # 配置文件
  │   ├── models/       # 数据模型
  │   ├── routes/       # 路由和控制器
  │   ├── services/     # 业务逻辑服务
  │   └── utils/        # 工具函数
  ├── static/           # 静态资源
  │   ├── css/          # 样式文件
  │   └── js/           # JavaScript 文件
  ├── templates/        # HTML 模板
  ├── scripts/          # 脚本文件
  ├── miniapp_platform/ # 小程序平台
  └── run.py            # 应用启动文件
  ```

### 1.2 核心组件

#### 后端组件
- **Flask**：Web 框架，处理 HTTP 请求和路由
- **Flask-SQLAlchemy**：ORM 框架，处理数据库操作
- **Flask-Bcrypt**：密码加密库，处理用户认证
- **SQLite**：默认数据库，轻量级文件数据库
- **PostgreSQL**：可选生产环境数据库（通过 psycopg2-binary 支持）

#### 前端组件
- **HTML5**：页面结构
- **Tailwind CSS**：样式框架
- **JavaScript**：客户端逻辑
- **Lucide**：图标库
- **ECharts**：图表库（可选，用于数据可视化）

## 2. 技术栈详细说明

### 2.1 后端技术

| 技术/库 | 版本 | 用途 | 配置文件 |
|---------|------|------|----------|
| Flask | 最新 | Web 框架 | app/__init__.py |
| Flask-SQLAlchemy | 最新 | ORM 框架 | app/__init__.py |
| Flask-Bcrypt | 最新 | 密码加密 | app/__init__.py |
| SQLite | 内置 | 开发数据库 | app/config/config.py |
| PostgreSQL | 最新 | 生产数据库 | app/config/config.py |

### 2.2 前端技术

| 技术/库 | 版本 | 用途 | 位置 |
|---------|------|------|------|
| HTML5 | 最新 | 页面结构 | templates/ |
| Tailwind CSS | 最新 | 样式框架 | 内联在 HTML 中 |
| JavaScript (ES6+) | 最新 | 客户端逻辑 | static/js/ |
| Lucide | 最新 | 图标库 | 内联在 HTML 中 |
| ECharts | 最新 | 图表库 | 可选，用于数据看板 |

## 3. 核心功能模块

### 3.1 认证模块 (auth)
- **功能**：用户登录、登出、权限验证
- **路由**：app/routes/auth.py
- **模型**：app/models/auth.py

### 3.2 用户管理模块 (users)
- **功能**：用户CRUD、角色管理、权限控制
- **路由**：app/routes/users.py
- **模型**：app/models/users.py

### 3.3 主数据管理模块 (masterdata)
- **功能**：机器类型、机器、部件、设备的层级管理
- **路由**：app/routes/masterdata.py
- **模型**：app/models/masterdata.py

### 3.4 红卡流程模块 (redcard)
- **功能**：红卡创建、状态更新、历史记录
- **路由**：app/routes/redcard.py
- **模型**：app/models/redcard.py
- **前端**：static/js/redcard.js

### 3.5 机器监控模块 (machine_monitoring)
- **功能**：机器状态监控、实时数据显示
- **路由**：app/routes/machine_monitoring.py
- **模板**：templates/machine_monitoring.html

### 3.6 传感器模块 (sensor)
- **功能**：传感器管理、数据模拟、类型管理
- **路由**：app/routes/sensor.py
- **模型**：app/models/sensor.py
- **前端**：static/js/masterdata.js

### 3.7 RE支柱数据看板 (re)
- **功能**：数据可视化、统计分析
- **路由**：app/routes/re.py
- **模板**：templates/re_dashboard.html

### 3.8 Why-why分析流程 (whywhy)
- **功能**：根因分析、问题追踪
- **路由**：app/routes/whywhy.py
- **模板**：templates/whywhy_analysis.html

## 4. 架构规范

### 4.1 路由规范
- 使用 **蓝图 (Blueprint)** 组织路由
- 蓝图命名：`xxx_bp`
- 路由前缀：使用蓝图默认前缀
- API 路由：以 `/api/` 开头

### 4.2 模型规范
- 继承自 `db.Model`
- 使用 `__tablename__` 定义表名
- 字段定义使用 SQLAlchemy 类型
- 关系定义使用 `db.relationship`

### 4.3 配置规范
- 配置类继承自 `Config` 基类
- 开发环境使用 `DevelopmentConfig`
- 生产环境使用 `ProductionConfig`
- 敏感配置使用环境变量

### 4.4 前端规范
- 使用 **Tailwind CSS** 进行样式设计
- JavaScript 代码使用 **ES6+** 语法
- 模块化组织 JS 文件
- 错误处理使用 `try-catch`
- DOM 操作前检查元素存在性

## 5. 启动与部署

### 5.1 开发环境
- **启动命令**：`python run.py`
- **数据库**：SQLite
- **端口**：5000
- **调试模式**：开启

### 5.2 生产环境
- **数据库**：PostgreSQL
- **调试模式**：关闭
- **配置文件**：使用 `ProductionConfig`

## 6. 技术范围限制

### 6.1 禁止使用的技术
- **新框架**：Django、FastAPI 等其他 Web 框架
- **新 ORM**：Peewee、SQLObject 等其他 ORM
- **新前端框架**：React、Vue、Angular 等
- **新样式框架**：Bootstrap、Foundation 等
- **新构建工具**：Webpack、Vite 等

### 6.2 推荐使用的技术
- **现有技术栈**：Flask、SQLAlchemy、Tailwind CSS
- **扩展**：Flask 官方扩展
- **工具库**：标准库 + 现有依赖

### 6.3 技术决策流程
- 新增技术需要团队评审
- 必须提供技术评估文档
- 优先考虑现有技术的扩展
- 确保与现有架构兼容

## 7. 代码规范

### 7.1 Python 代码规范
- 遵循 **PEP 8** 规范
- 函数和变量命名使用小写蛇形命名法
- 类名使用驼峰命名法
- 模块级常量使用大写蛇形命名法
- 每行代码不超过 79 字符

### 7.2 JavaScript 代码规范
- 变量命名使用驼峰命名法
- 函数命名使用驼峰命名法
- 常量使用大写蛇形命名法
- 代码缩进使用 4 空格
- 每行代码不超过 80 字符

### 7.3 HTML 代码规范
- 使用语义化标签
- 缩进使用 2 空格
- 标签属性使用双引号
- 内联 Tailwind CSS 类
- 避免使用内联样式

## 8. 安全规范

### 8.1 认证安全
- 使用 **Flask-Bcrypt** 进行密码加密
- 密码强度验证
- 会话管理
- CSRF 保护

### 8.2 数据安全
- SQL 注入防护（使用 ORM）
- XSS 防护（使用 `escapeHtml` 函数）
- 输入验证
- 敏感数据保护

### 8.3 部署安全
- HTTPS 配置
- 防火墙设置
- 定期备份
- 安全更新

## 9. 性能优化

### 9.1 数据库优化
- 索引优化
- 查询优化
- 批量操作
- 缓存策略

### 9.2 前端优化
- 静态资源压缩
- 图片优化
- 代码分割
- 懒加载

### 9.3 后端优化
- 缓存机制
- 异步处理
- 连接池
- 负载均衡

## 10. 开发流程

### 10.1 开发环境设置
- 虚拟环境：`python -m venv venv`
- 依赖安装：`pip install -r requirements.txt`
- 数据库初始化：`python run.py`

### 10.2 代码提交规范
- 提交信息：清晰描述变更内容
- 分支管理：功能分支 + 主分支
- 代码审查：PR 流程
- 测试：单元测试 + 集成测试

### 10.3 文档规范
- 代码注释：函数文档字符串
- API 文档：Swagger/OpenAPI
- 架构文档：架构图 + 说明
- 部署文档：部署步骤 + 配置

## 11. 故障排除

### 11.1 常见问题
- **启动失败**：检查端口占用、依赖安装
- **数据库错误**：检查连接配置、表结构
- **路由错误**：检查蓝图注册、URL 路径
- **前端错误**：检查浏览器控制台、网络请求

### 11.2 调试工具
- **Flask 调试模式**：开启 DEBUG=True
- **日志系统**：logging 模块
- **浏览器开发者工具**：Console、Network、Elements
- **数据库工具**：SQLite Browser、pgAdmin

## 12. 版本控制

### 12.1 Git 规范
- 分支命名：`feature/xxx`、`bugfix/xxx`
- 提交频率：小而频繁的提交
- 合并策略：Squash 合并
- 标签管理：版本号标签

### 12.2 版本号规范
- 格式：`MAJOR.MINOR.PATCH`
- MAJOR：重大变更
- MINOR：新功能
- PATCH：Bug 修复

## 13. 结论

本项目采用 Flask + SQLAlchemy + Tailwind CSS 的技术栈，具有清晰的分层架构和模块化设计。为确保项目的稳定性和可维护性，**禁止引入新的框架和技术**，所有开发必须基于现有技术栈进行扩展和优化。

通过遵循本规范，团队可以保持代码风格的一致性，提高开发效率，降低维护成本，同时确保系统的安全性和性能。