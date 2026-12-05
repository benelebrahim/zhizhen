# 职真 (ZhiZhen) — 企业级 AI 招聘真实性核验与反简历注水平台

面向 **智联招聘 (Zhaopin)** 企业赛道的完整全栈 MVP：通过 **DeepSeek 大陆直连（零 VPN）**，实现简历关键声明提取、原文逐句溯源高亮、工程原理矛盾审计，以及动态生成的 **5 分钟（300 秒）微工位实战测评** 与可打印 PDF 终审报告。

---

## 核心特性

1. **零 VPN 大陆直连兼容**：
   - 后端使用官方 `openai` Python SDK 直连 `https://api.deepseek.com`（模型 `deepseek-flash`，JSON Object 模式）。
   - 前端零 Google Fonts、零外部 CDN，纯系统中文无衬线字体栈与本地 `lucide-react` 图标。
2. **四阶段企业级核验工作流**：
   - **阶段一 · 简历与岗位录入**：支持 `.pdf` / `.txt`（最大 10 MB，自动拦截损坏/加密 PDF）上传与文本直贴，内置 **「加载演示数据」** 评委一键体验模式。
   - **阶段二 · 声明核验与原文溯源**：提取 4–6 项关键声明，锁定简历原话 `verbatim_quote` 并双向联动高亮定位，提供风险等级（高风险存疑 / 需深度追问 / 基本可信）、工程依据与一键复制面试追问话术。
   - **阶段三 · 5 分钟微工位实战测评**：针对最高风险声明动态生成真实业务排查任务，配备基于 `Date.now()` 差值防漂移的 300 秒倒计时、单次自动交卷锁及防刷新提醒。
   - **阶段四 · 企业级终审背调报告**：融合简历真实度与微工位实战分，输出录用建议结论、分维度评分与终面追问清单，支持 `@media print` 浅色高对比度一键打印/导出 PDF。
3. **高信任企业 SaaS 视觉体系**：
   - 默认浅色极简工作台（`#F8FAFC` 背景、`#E5E7EB` 1px 细边框、`#1D4ED8` 企业蓝），顶部支持 **浅色 / 深色主题切换**。

---

## 快速启动

### 1. 配置环境变量
复制 `.env.example` 为 `.env`，并填入有效的 DeepSeek API 密钥：

```env
DEEPSEEK_API_KEY=sk-你的有效DeepSeek密钥
DEEPSEEK_BASE_URL=https://api.deepseek.com
BACKEND_HOST=127.0.0.1
BACKEND_PORT=8000
CORS_ORIGINS=http://localhost:3000,http://127.0.0.1:3000
NEXT_PUBLIC_API_BASE_URL=http://127.0.0.1:8000
NEXT_TELEMETRY_DISABLED=1
```

### 2. 启动后端（FastAPI）

```powershell
# 创建虚拟环境并安装依赖
python -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r backend\requirements.txt

# 启动 FastAPI 服务 (http://127.0.0.1:8000)
.\.venv\Scripts\python.exe -m uvicorn backend.main:app --host 127.0.0.1 --port 8000 --reload
```

### 3. 启动前端（Next.js 14）

```powershell
cd frontend
npm install
npm run dev
```

打开浏览器访问 `http://127.0.0.1:3000`，点击右上角 **「加载演示数据」** 即可一键体验完整四阶段核验流程。

---

## 接口契约

| Method | Path | 说明 |
| --- | --- | --- |
| `GET` | `/api/health` | 返回后端健康状态、`deepseek_configured` 及 `vpn_required: false` |
| `GET` | `/api/demo-preset` | 返回内置智联招聘高级后端/AI应用架构师 JD 及含隐蔽注水指标的中文简历 |
| `POST` | `/api/audit` | 接收 `multipart/form-data`（`resume_file` / `resume_text`、`job_description`、`target_role`），返回 `AuditResponse` |
| `POST` | `/api/evaluate-task` | 接收 `application/json`（`TaskEvaluationRequest`），返回 `TaskEvaluationResponse` |

---

## 运行测试

```powershell
# 运行后端单元测试与容错测试
.\.venv\Scripts\python.exe -m pytest backend\tests\test_smoke.py -v

# 如需附带真实 DeepSeek 联网冒烟测试（需余额充足的有效 API Key）
$env:RUN_LIVE_DEEPSEEK_TEST="1"; .\.venv\Scripts\python.exe -m pytest backend\tests\test_smoke.py -v
```
