# AI 处理服务文档说明

## 📋 文档清单

本目录包含的 AI 服务文档：

### 1. **openapi.json** (16.1 KB)
- 标准的 OpenAPI 3.0 规范文档
- 机器可读格式，用于自动生成客户端库或集成工具
- 包含完整的 API 定义、参数、请求体、响应格式等

### 2. **AI_Service_API_详细文档.md** 
- 中文详细文档
- 包含 7 个 API 端点的完整说明
- **适合手动集成或快速查阅**

### 3. **AI_Service_API_Docs.md**
- 英文 API 文档（基于 openapi.json 生成）
- 参数说明、请求体、响应格式

### 4. **AI_Service_API_Docs.html**
- Swagger UI 风格的交互式文档
- 可在浏览器中直接打开查看和测试

---

## 🚀 快速开始

### 推荐阅读顺序：
1. 先读 **AI_Service_API_详细文档.md** 了解整体 API 结构
2. 查看具体端点的详细参数说明
3. 通过 **AI_Service_API_Docs.html** 进行交互式测试

### 在线访问：
如果服务正在运行，可以直接访问：
- **Swagger UI**: http://localhost:8001/docs
- **ReDoc**: http://localhost:8001/redoc
- **OpenAPI JSON**: http://localhost:8001/openapi.json

---

## 📚 API 端点概览

| 序号 | 方法 | 路径 | 功能 | 说明 |
|------|------|------|------|------|
| 1 | GET | `/health` | 健康检查 | 检查服务状态 |
| 2 | POST | `/v1/check` | 冲突检测 | 运行冲突检测规则 |
| 3 | POST | `/v1/entities` | 实体提取 | 从文本中提取桥梁实体 |
| 4 | POST | `/v1/process/start` | 启动处理 | 启动图纸处理任务 |
| 5 | POST | `/v1/quantity/calculate` | 计算工程量 | 计算工程量 |
| 6 | POST | `/v1/quantity/export` | 导出工程量 | 导出工程量 Excel |
| 7 | POST | `/v1/report/generate` | 生成报告 | 生成冲突检测报告 |

---

## 🔧 服务信息

- **服务名称**: PDFCAD-Get AI Service
- **版本**: 0.1.0
- **描述**: 公路桥梁智能审图 AI 处理服务
- **Base URL**: http://localhost:8001
- **认证**: 无需认证（开发环境）

---

## 📝 文件使用建议

### openapi.json
**何时使用**:
- 自动代码生成
- IDE 插件集成
- API 客户端库生成
- API 网关配置

**生成客户端命令**:
```bash
# 使用 OpenAPI Generator
openapi-generator-cli generate -i openapi.json -g python -o ./generated

# 使用 Swagger Codegen
swagger-codegen generate -i openapi.json -l python -o ./generated
```

### AI_Service_API_详细文档.md
**何时使用**:
- 快速查阅 API 参数
- 集成到项目文档
- 开发者手册
- 技术支持参考

### AI_Service_API_Docs.html
**何时使用**:
- 交互式 API 测试
- 在线文档浏览
- 演示给客户或团队

---

## ✅ 验证清单

- ✓ openapi.json - 16.1 KB
- ✓ AI_Service_API_详细文档.md - 已生成
- ✓ AI_Service_API_Docs.md - 已生成
- ✓ AI_Service_API_Docs.html - 已生成
- ✓ 7 个 API 端点已记录
- ✓ 所有文档已保存到 D:\PDFCAD-Get\

---

## 📞 支持

如有问题，请检查：
1. AI 服务是否正在运行 (localhost:8001)
2. 网络连接是否正常
3. 查阅对应的详细文档

**生成时间**: 2026-03-18 (Wed)
