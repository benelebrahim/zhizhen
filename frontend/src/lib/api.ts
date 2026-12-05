import type {
  AuditResponse,
  DemoPresetResponse,
  HealthResponse,
  TaskEvaluationRequest,
  TaskEvaluationResponse,
} from "@/types/api";

const API_BASE_URL = (
  process.env.NEXT_PUBLIC_API_BASE_URL || "http://127.0.0.1:8000"
).replace(/\/+$/, "");

async function parseErrorMessage(response: Response): Promise<string> {
  try {
    const data = await response.json();
    if (typeof data?.detail === "string" && data.detail.trim()) {
      return data.detail.trim();
    }
    if (Array.isArray(data?.detail) && data.detail.length > 0) {
      return data.detail
        .map((item: { msg?: string }) => item.msg || "参数校验失败")
        .join("；");
    }
  } catch {
    // Ignore JSON parse error
  }
  return `请求失败（HTTP ${response.status}），请检查后端服务状态后重试。`;
}

export async function fetchHealth(): Promise<HealthResponse> {
  const res = await fetch(`${API_BASE_URL}/api/health`, {
    method: "GET",
    cache: "no-store",
  });
  if (!res.ok) {
    throw new Error(await parseErrorMessage(res));
  }
  return res.json();
}

export async function fetchDemoPreset(): Promise<DemoPresetResponse> {
  const res = await fetch(`${API_BASE_URL}/api/demo-preset`, {
    method: "GET",
    cache: "no-store",
  });
  if (!res.ok) {
    throw new Error(await parseErrorMessage(res));
  }
  return res.json();
}

export async function submitAudit(params: {
  resumeFile?: File | null;
  resumeText?: string;
  jobDescription: string;
  targetRole: string;
}): Promise<AuditResponse> {
  const formData = new FormData();
  if (params.resumeFile) {
    formData.append("resume_file", params.resumeFile);
  }
  if (params.resumeText && params.resumeText.trim()) {
    formData.append("resume_text", params.resumeText.trim());
  }
  formData.append("job_description", params.jobDescription.trim());
  formData.append("target_role", params.targetRole.trim());

  const res = await fetch(`${API_BASE_URL}/api/audit`, {
    method: "POST",
    body: formData,
  });

  if (!res.ok) {
    throw new Error(await parseErrorMessage(res));
  }
  return res.json();
}

export async function evaluateTask(
  payload: TaskEvaluationRequest
): Promise<TaskEvaluationResponse> {
  const res = await fetch(`${API_BASE_URL}/api/evaluate-task`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify(payload),
  });

  if (!res.ok) {
    throw new Error(await parseErrorMessage(res));
  }
  return res.json();
}
