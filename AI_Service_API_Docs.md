# AI Service API Documentation

## Service Information
- **Title**: PDFCAD-Get AI Service
- **Version**: 0.1.0
- **Description**: 公路桥梁智能审图 AI 处理服务
- **Base URL**: http://localhost:8001

---

## Endpoints


### `/health`

#### **GET** - Health

**Responses**:
- `200`: Successful Response

---

### `/v1/check`

#### **POST** - Check Conflicts

运行冲突检测规则

**Request Body**:
```
Content-Type: application/json

```

**Responses**:
- `200`: Successful Response
- `422`: Validation Error

---

### `/v1/entities`

#### **POST** - Extract Entities

从文本中提取桥梁实体

**Request Body**:
```
Content-Type: application/json

```

**Responses**:
- `200`: Successful Response
- `422`: Validation Error

---

### `/v1/process/start`

#### **POST** - Start Process

启动图纸处理任务

**Request Body**:
```
Content-Type: application/json

```

**Responses**:
- `200`: Successful Response
- `422`: Validation Error

---

### `/v1/quantity/calculate`

#### **POST** - Calculate Quantities

计算工程量

**Request Body**:
```
Content-Type: application/json

```

**Responses**:
- `200`: Successful Response
- `422`: Validation Error

---

### `/v1/quantity/export`

#### **POST** - Export Quantities

导出工程量 Excel

**Request Body**:
```
Content-Type: application/json

```

**Responses**:
- `200`: Successful Response
- `422`: Validation Error

---

### `/v1/report/generate`

#### **POST** - Generate Report

生成冲突检测报告

**Request Body**:
```
Content-Type: application/json

```

**Responses**:
- `200`: Successful Response
- `422`: Validation Error

---
