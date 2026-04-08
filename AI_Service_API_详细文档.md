# AI 处理服务 API 完整文档

## 一、服务基本信息


- **服务名称**: PDFCAD-Get AI Service
- **API 版本**: 0.1.0
- **描述**: 公路桥梁智能审图 AI 处理服务
- **联系方式**: N/A
- **Base URL**: http://localhost:8001

---

## 二、认证方式

无需认证（开发环境）

---

## 三、API 端点详细说明


### 1. `GET /health`

**功能**: Health

**可能的响应**:

- **200**: Successful Response

---

### 2. `POST /v1/check`

**功能**: Check Conflicts

**详细描述**: 运行冲突检测规则

**请求体**:

- **Content-Type**: `application/json`
**可能的响应**:

- **200**: Successful Response
- **422**: Validation Error

---

### 3. `POST /v1/entities`

**功能**: Extract Entities

**详细描述**: 从文本中提取桥梁实体

**请求体**:

- **Content-Type**: `application/json`
**可能的响应**:

- **200**: Successful Response
- **422**: Validation Error

---

### 4. `POST /v1/process/start`

**功能**: Start Process

**详细描述**: 启动图纸处理任务

**请求体**:

- **Content-Type**: `application/json`
**可能的响应**:

- **200**: Successful Response
- **422**: Validation Error

---

### 5. `POST /v1/quantity/calculate`

**功能**: Calculate Quantities

**详细描述**: 计算工程量

**分类**: quantity

**请求体**:

- **Content-Type**: `application/json`
**可能的响应**:

- **200**: Successful Response
- **422**: Validation Error

---

### 6. `POST /v1/quantity/export`

**功能**: Export Quantities

**详细描述**: 导出工程量 Excel

**分类**: quantity

**请求体**:

- **Content-Type**: `application/json`
**可能的响应**:

- **200**: Successful Response
- **422**: Validation Error

---

### 7. `POST /v1/report/generate`

**功能**: Generate Report

**详细描述**: 生成冲突检测报告

**分类**: report

**请求体**:

- **Content-Type**: `application/json`
**可能的响应**:

- **200**: Successful Response
- **422**: Validation Error

---


## 四、总结

- **总端点数**: 7
- **基础 URL**: http://localhost:8001
- **文档地址**: http://localhost:8001/docs (Swagger UI)
- **OpenAPI 规范**: http://localhost:8001/openapi.json

---

## 五、常见错误码

| 状态码 | 含义 |
|--------|------|
| 200 | 请求成功 |
| 400 | 请求参数错误 |
| 404 | 资源不找到 |
| 500 | 服务器内部错误 |

---

**文档生成时间**: C:\Temp\generate_detailed_docs.py
