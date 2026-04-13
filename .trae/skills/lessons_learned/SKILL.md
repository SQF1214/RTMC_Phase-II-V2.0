---
name: "lessons_learned"
description: "记录项目开发中遇到的问题、修复方案和教训。Invoke when遇到反复检查无法解决的问题或需要避免重复错误时。"
---

# Lessons Learned - 项目问题记录与经验总结

## 问题背景
在本项目中，我们遇到了红卡创建功能反复无法修复的问题，期间经历了多次尝试和错误。本文档详细记录了问题的根本原因、调查过程、修复方案和重要教训。

---

## 问题一：错误的应用启动文件

### 问题描述
红卡创建功能一直无法正常工作，点击"红卡创建"按钮没有反应，或者出现各种错误。

### 错误调查过程
1. 最初检查了红卡JavaScript代码，发现有按钮元素不存在性检查问题
2. 修复了JavaScript中的元素存在性检查
3. 仍然无法创建红卡
4. 检查后端API路由，发现路由存在
5. 最终发现**应用是用错误的文件启动的！**

### 根本原因
项目中有两个启动文件：
- `app.py` - 这是旧的、不完整的文件，只包含模型定义但没有路由
- `run.py` - 这才是正确的启动文件，使用完整的蓝图架构

开发者一直在用 `app.py` 启动应用，导致缺少所有路由！

### 修复方案
1. **停止使用 app.py**，改用正确的 `run.py` 启动应用
2. 重命名混乱的 `app.py` 为 `app.py.bak` 以避免混淆
3. 使用命令：`python run.py`

### 教训
- **永远先确认应用是用正确的文件启动的！**
- 当功能完全无法工作时，首先检查应用启动方式
- 项目重构后，旧文件可能会造成混淆，应该及时删除或重命名

---

## 问题二：数据库NOT NULL约束失败

### 问题描述
应用启动正确后，红卡创建仍然失败，错误信息：
```
sqlalchemy.exc.IntegrityError: (sqlite3.IntegrityError) NOT NULL constraint failed: red_card.creator_email
```

### 错误调查过程
1. 查看错误日志，发现 `creator_email` 字段是 None
2. 检查红卡模型定义，发现有多个 NOT NULL 字段
3. 对比创建红卡的代码，发现缺少两个关键字段

### 根本原因
在 `app/routes/redcard.py` 的红卡创建代码中，缺少两个必须字段：
1. `creator_email` - 创建者的邮箱（NOT NULL）
2. `urgency` - 紧急程度（NOT NULL）

### 修复方案
在 `app/routes/redcard.py` 的红卡创建代码中添加缺失字段：
```python
card = RedCard(
    serial_no=serial_no,
    report_date=shanghai_date_iso(),
    reporter_name=reporter_name,
    shift=shift,
    card_type=card_type,
    location_type=location_type,
    location_id=location_id,
    location_label=location_label,
    problem_description=problem_description,
    improvement_suggestion=improvement_suggestion,
    creator_id=user.id,
    creator_email=user.email,  # 添加创建者邮箱
    is_public=True,
    status='unprocessed',
    urgency='medium'           # 添加紧急程度默认值
)
```

### 教训
- **当遇到数据库 NOT NULL 约束错误时，直接检查模型定义和创建代码**
- 对比模型中定义的 NOT NULL 字段和实际传入的字段
- 不要假设模型会有默认值，除非明确定义了

---

## 问题三：JavaScript事件绑定问题

### 问题描述
红卡创建按钮点击没有反应，JavaScript控制台有错误。

### 错误调查过程
1. 检查浏览器控制台，发现有 "Cannot read properties of null" 错误
2. 追踪到是因为代码直接访问不存在的DOM元素
3. 多个按钮和选择器元素在某些页面中不存在

### 根本原因
红卡JavaScript代码中，多处直接使用：
```javascript
document.getElementById('some-id').addEventListener(...)
```
没有检查元素是否存在，如果元素不存在就会报错，阻止后续代码执行。

### 修复方案
为所有DOM元素访问添加存在性检查：
```javascript
const someElement = document.getElementById('some-id')
if (someElement) {
    someElement.addEventListener('click', function() {
        // 代码
    })
}
```

### 教训
- **永远在访问DOM元素前检查元素是否存在！**
- 特别在多个页面共享同一个JavaScript文件时
- 一个元素不存在导致的错误会阻止整个脚本执行

---

## 通用调查流程 Checklist

当遇到问题时，按以下顺序检查：

### 1. 应用启动检查
- [ ] 确认是用正确的启动文件启动的
- [ ] 检查启动日志，确认没有初始化错误
- [ ] 确认所有蓝图/路由都已正确注册

### 2. 前端检查
- [ ] 打开浏览器开发者工具（F12）
- [ ] 检查Console标签页是否有JavaScript错误
- [ ] 检查Network标签页，查看API请求是否成功
- [ ] 确认DOM元素ID与JavaScript中使用的一致

### 3. 后端检查
- [ ] 检查服务器日志，查看是否有错误
- [ ] 确认API端点存在且路由正确
- [ ] 检查数据库模型定义
- [ ] 检查数据库约束（NOT NULL, UNIQUE等）

### 4. 数据完整性检查
- [ ] 对比模型定义和实际创建代码
- [ ] 确认所有NOT NULL字段都有值
- [ ] 检查外键约束
- [ ] 检查唯一约束

---

## 关键经验总结

1. **先找最基础的问题**：当功能完全不工作时，先从应用启动方式开始检查，而不是直接跳到代码细节。

2. **不要假设**：不要假设文件、元素、字段存在，总是检查确认。

3. **错误日志是朋友**：仔细阅读错误信息，它通常会直接告诉你问题所在。

4. **重构要谨慎**：项目重构后，确保旧文件不会造成混淆，及时清理。

5. **Checklist的重要性**：遇到复杂问题时，使用系统化的检查流程，避免遗漏基础问题。

---

## 项目特定注意事项

### 启动应用
- ✅ **正确方式**：`python run.py`
- ❌ **错误方式**：`python app.py`

### 项目结构
- 所有模型在 `app/models/`
- 所有路由在 `app/routes/`
- 使用蓝图架构组织代码

### 数据库模型
- 仔细检查NOT NULL约束
- 红卡模型特别注意：`creator_email` 和 `urgency` 字段

---

## 快速修复指南

### 红卡创建失败快速诊断
1. 确认是用 `python run.py` 启动的
2. 检查浏览器Console是否有JS错误
3. 检查Network标签，看API请求
4. 检查服务器日志，看是否有NOT NULL错误

### 常见错误速查
| 错误症状 | 可能原因 | 检查项 |
|---------|---------|--------|
| 点击按钮无反应 | JS错误 | 检查浏览器Console |
| API请求404 | 路由未注册 | 确认启动文件正确 |
| 数据库NOT NULL错误 | 缺少字段 | 对比模型和创建代码 |
| BuildError: Could not build url | url_for路径错误 | 检查蓝图前缀 |

