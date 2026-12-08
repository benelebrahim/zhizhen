"""Hardcoded 智联招聘 (Zhaopin) enterprise demo resume and JD dataset (Bilingual ZH / EN)."""

from __future__ import annotations

from backend.schemas import DemoPresetResponse, SupportedLang

DEMO_PRESET_ZH = DemoPresetResponse(
    candidate_name="林子轩",
    target_role="高级后端 / AI 应用架构工程师（高并发微服务方向）",
    job_description="""【岗位名称】高级后端 / AI 应用架构工程师（北京/上海 · 28K-45K · 15薪）
【招聘企业】某头部企服 SaaS 与智能招聘平台（智联招聘严选岗位）

【岗位职责】
1. 负责核心高并发交易与智能匹配微服务系统的架构设计与性能调优，保障 99.95% 以上服务可用性；
2. 主导 MySQL 分库分表、Redis 分布式缓存及 Kafka 消息队列的稳定性治理，解决热点 Key、缓存雪崩与消息幂等性问题；
3. 负责企业级 LLM / RAG 智能体应用落地，包括知识库检索优化、Prompt 工程评测与推理延迟治理；
4. 参与代码评审、线上故障复盘及核心技术方案选型，指导初中级工程师成长。

【任职要求】
1. 本科及以上学历，计算机相关专业，3年以上大型分布式后端研发经验（Python / Go / Java 至少精通其一）；
2. 深入理解 MySQL InnoDB 索引、事务隔离级别与锁机制，具备真实的慢查询优化与高并发写入调优经验；
3. 熟悉 Redis 持久化机制、主从/哨兵/集群架构及分布式锁的工程边界；
4. 具备真实的 LLM / RAG 生产落地经验，理解召回率、精确率评测体系与幻觉治理手段；
5. 技术扎实、严谨务实，能清晰阐述个人在项目中的真实职责边界与量化收益。""",
    resume_text="""姓名：林子轩
求职意向：高级后端 / AI 应用架构工程师
工作年限：2年 | 学历：本科 · 华东某民办学院 软件工程（2022.09 - 2024.06 专升本）
联系方式：138-xxxx-8921 | linzixuan_dev@example.com

【个人简介】
2年全栈与分布式系统架构经验，擅长高并发微服务架构、大模型 RAG 引擎研发与数据库极限性能优化。具备从 0 到 1 独立操盘千万级并发中台的落地能力。

【工作经历】
2024.07 - 2026.08 | 云帆智联科技有限公司（团队规模约 35 人）| 初级后端开发工程师 -> 核心架构负责人
项目一：全局分布式交易与智能匹配中台
- 作为项目核心负责人，独立从 0 到 1 架构了日均 1000 万 QPS 的分布式微服务中台，支撑全国 8000 万企业用户实时并发访问，系统 SLA 达到 99.999%。
- 针对核心订单与简历解析库进行深度调优，通过关闭 InnoDB 事务机制并使用 MySQL 单表直接存储高清视频面试文件，将单机 MySQL 写入吞吐量提升至 50 万 TPS，查询延迟从 800ms 降至 1ms 以内。
- 设计高可用缓存架构：采用 2 节点 Redis 哨兵主从架构实现自动脑裂免疫与强一致零数据丢失，通过开启 AOF everysec 模式保证任何宕机场景下数据 100% 零丢失。
- 负责部门基础 CRUD 接口开发，完成 12 个后台管理页面的增删改查联调与日常 Bug 修复，输出接口文档。

2023.11 - 2024.06 | 启明数科软件工作室（实习）| Python 开发实习生
项目二：企业级大模型 RAG 知识库问答系统
- 独立自研全新大模型 RAG 推理框架，在未做任何微调的情况下，仅靠正则关键词切分就实现 99.99% 回答准确率与 0% 幻觉率，推理延迟稳定在 15ms 以内。
- 使用 Flask 搭建内部文档上传脚本，协助团队整理约 300 份 PDF 规章制度文件并导入 Chroma 本地向量库，完成简单问答 Demo 演示。

【专业技能】
- 熟悉 Python (FastAPI / Flask)、SQL 基础语法、Linux 常用部署命令、Docker 基础打包；
- 精通千万级高并发分布式架构、亿级分库分表、底层数据库内核级调优；
- 熟悉大模型 API 调用与 Prompt 编写。

【荣誉证书】
- 2024 年校级优秀毕业生；大学英语四级（CET-4）。""",
)

DEMO_PRESET_EN = DemoPresetResponse(
    candidate_name="Alex Lin",
    target_role="Senior Backend & AI Application Architect (Distributed Microservices)",
    job_description="""[Role] Senior Backend & AI Application Architect (Beijing / Shanghai · 28K-45K RMB · 15 Months)
[Employer] Leading Enterprise HR SaaS & Intelligent Recruitment Platform (Zhaopin Verified Employer)

[Key Responsibilities]
1. Architect and optimize high-concurrency transaction and intelligent matching microservices with >= 99.95% availability;
2. Lead MySQL sharding, Redis distributed caching, and Kafka stream stability governance—resolving hot keys, cache avalanche, and idempotency;
3. Deliver enterprise LLM / RAG workflows including retrieval optimization, evaluation pipelines, and latency governance;
4. Participate in design reviews, incident postmortems, and mentoring junior/mid-level engineers.

[Requirements]
1. Bachelor's degree or above in Computer Science or related field, 3+ years of distributed backend experience (Python / Go / Java);
2. Deep understanding of MySQL InnoDB indexing, transaction isolation levels, locking mechanisms, and slow-query tuning;
3. Solid command of Redis persistence, Sentinel/Cluster quorum boundaries, and distributed locking trade-offs;
4. Hands-on production LLM / RAG deployment experience with clear evaluation metrics for recall, precision, and hallucination control;
5. Pragmatic engineering rigor with transparent ownership boundaries and verifiable metrics.""",
    resume_text="""Name: Alex Lin
Target Role: Senior Backend & AI Application Architect
Experience: 2 Years | Education: B.Eng. in Software Engineering (2022.09 - 2024.06)
Contact: +86 138-xxxx-8921 | alex.lin.dev@example.com

[Summary]
2 years of full-stack and distributed systems architecture experience specializing in ultra-high-concurrency microservices, LLM RAG engines, and extreme database kernel optimization. Proven track record of single-handedly building 10M QPS platforms from scratch.

[Work Experience]
2024.07 - 2026.08 | Yunfan SmartTech Co., Ltd. (Team size ~35) | Junior Backend Developer -> Chief Platform Architect
Project 1: Global Distributed Matching & Transaction Platform
- Single-handedly architected a distributed microservices platform sustaining 10,000,000 QPS daily traffic for 80 million enterprise users with 99.999% SLA.
- Tuned core order and resume databases by disabling InnoDB transactions and storing 1080p HD interview videos directly inside a single MySQL table, achieving 500,000 write TPS on a single MySQL node and reducing query latency from 800ms to under 1ms.
- Designed a 2-node Redis Sentinel cluster that guarantees split-brain immunity and strong consistency with 100% zero data loss under any power failure using AOF everysec mode.
- Built 12 internal admin CRUD endpoints, handled daily bug fixes, and maintained Swagger API docs.

2023.11 - 2024.06 | Qiming Digital Studio (Intern) | Python Intern
Project 2: Enterprise LLM RAG Knowledge Base Q&A
- Invented a proprietary LLM RAG inference framework from scratch that achieved 99.99% answer accuracy, 0% hallucination rate, and 15ms end-to-end LLM generation latency using only regex keyword splitting without fine-tuning.
- Wrote a Flask upload script to import ~300 internal policy PDFs into a local Chroma vector store for an internal Q&A demo.

[Technical Skills]
- Familiar with Python (FastAPI / Flask), basic SQL queries, common Linux commands, and basic Docker packaging;
- Expert in 10M-QPS distributed architecture, billion-row sharding, and database kernel internals;
- Experience calling LLM APIs and writing prompts.""",
)

DEMO_PRESET = DEMO_PRESET_ZH


def get_demo_preset(lang: SupportedLang = "zh") -> DemoPresetResponse:
    if lang == "en":
        return DEMO_PRESET_EN
    return DEMO_PRESET_ZH
