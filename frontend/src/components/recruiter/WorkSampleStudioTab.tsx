"use client";

import React, { useEffect, useState } from "react";
import {
  AlertCircle,
  Briefcase,
  Check,
  CheckCircle2,
  Code2,
  Copy,
  Edit3,
  ExternalLink,
  ListChecks,
  Loader2,
  Lock,
  MessageSquare,
  Plus,
  RefreshCw,
  Send,
  Trash2,
  X,
} from "lucide-react";
import { localizeError, useLanguage } from "@/lib/i18n";
import type { MessageKey } from "@/lib/messages";
import {
  deleteWorkSample,
  generateWorkSamples,
  publishSession,
  updateWorkSample,
} from "@/lib/api";
import type {
  SessionRecord,
  SupportedLang,
  TaskFormat,
  WorkSample,
  WorkSampleLocaleContent,
  WorkSampleQuestion,
  WorkSampleSlotIndex,
} from "@/types/api";

interface WorkSampleStudioTabProps {
  session: SessionRecord;
  onSessionUpdated: () => Promise<void>;
}

const ALL_SLOTS: readonly WorkSampleSlotIndex[] = [0, 1, 2];
const FORMAT_KEYS: Record<TaskFormat, MessageKey> = {
  job_simulation: "formatJobSimulation",
  multi_select: "formatMultiSelect",
  structured_qa: "formatStructuredQa",
  code_edit: "formatCodeEdit",
};

function defaultQuestionPair(
  idx: number,
  format: TaskFormat
): { zh: WorkSampleQuestion; en: WorkSampleQuestion } {
  const qid = `q${idx + 1}`;
  if (format === "multi_select") {
    return {
      zh: {
        id: qid,
        prompt: "",
        selection_mode: "single",
        options: [
          { id: "A", label: "" },
          { id: "B", label: "" },
          { id: "C", label: "" },
          { id: "D", label: "" },
        ],
        include_rationale: idx === 1,
      },
      en: {
        id: qid,
        prompt: "",
        selection_mode: "single",
        options: [
          { id: "A", label: "" },
          { id: "B", label: "" },
          { id: "C", label: "" },
          { id: "D", label: "" },
        ],
        include_rationale: idx === 1,
      },
    };
  }
  return {
    zh: {
      id: qid,
      prompt: "",
      placeholder: "请用 1–3 句简明要点作答…",
    },
    en: {
      id: qid,
      prompt: "",
      placeholder: "Answer in 1–3 concise sentences…",
    },
  };
}

function emptyLocaleContent(format: TaskFormat): WorkSampleLocaleContent {
  return {
    topic_tag: "",
    title: "",
    summary: "",
    scenario: "",
    instructions: [""],
    questions:
      format === "code_edit" || format === "job_simulation"
        ? []
        : [
            defaultQuestionPair(0, format).zh,
            defaultQuestionPair(1, format).zh,
          ],
    starter_code: "",
    artifact_context: "",
    response_placeholder: "",
  };
}

export default function WorkSampleStudioTab({
  session,
  onSessionUpdated,
}: WorkSampleStudioTabProps) {
  const { language, t } = useLanguage();
  const isLocked =
    session.status === "published" ||
    session.status === "reading" ||
    session.status === "answering" ||
    session.status === "in_progress" ||
    session.status === "completed";

  const [previewLangBySlot, setPreviewLangBySlot] = useState<
    Record<number, SupportedLang>
  >({
    0: language,
    1: language,
    2: language,
  });

  const [selectedRegenFormat, setSelectedRegenFormat] = useState<
    Record<number, TaskFormat>
  >({
    0: "job_simulation",
    1: "multi_select",
    2: "structured_qa",
  });

  const [visibleSlotCount, setVisibleSlotCount] = useState<number>(() =>
    Math.max(1, Math.min(3, session.work_samples.length || 1))
  );
  const [generateCount, setGenerateCount] = useState<number>(() =>
    Math.max(1, Math.min(3, session.work_samples.length || 3))
  );

  useEffect(() => {
    setPreviewLangBySlot({
      0: language,
      1: language,
      2: language,
    });
  }, [language]);

  useEffect(() => {
    const nextMap: Record<number, TaskFormat> = {
      0: "job_simulation",
      1: "multi_select",
      2: "structured_qa",
    };
    for (const ws of session.work_samples) {
      nextMap[ws.slot_index] = ws.task_format;
    }
    setSelectedRegenFormat(nextMap);

    if (isLocked) {
      setVisibleSlotCount(
        Math.max(1, Math.min(3, session.work_samples.length || 1))
      );
    } else if (session.work_samples.length > 0) {
      setVisibleSlotCount((prev) =>
        Math.max(prev, Math.min(3, session.work_samples.length))
      );
    }
  }, [isLocked, session.work_samples]);

  const [isGeneratingAll, setIsGeneratingAll] = useState(false);
  const [regeneratingSlot, setRegeneratingSlot] =
    useState<WorkSampleSlotIndex | null>(null);
  const [removingSlot, setRemovingSlot] =
    useState<WorkSampleSlotIndex | null>(null);
  const [togglingSlot, setTogglingSlot] =
    useState<WorkSampleSlotIndex | null>(null);
  const [isPublishing, setIsPublishing] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Custom Edit Modal state
  const [editingSlot, setEditingSlot] = useState<WorkSampleSlotIndex | null>(
    null
  );
  const [editFormat, setEditFormat] = useState<TaskFormat>("job_simulation");
  const [editLangTab, setEditLangTab] = useState<SupportedLang>("zh");
  const [editZh, setEditZh] = useState<WorkSampleLocaleContent>(
    emptyLocaleContent("job_simulation")
  );
  const [editEn, setEditEn] = useState<WorkSampleLocaleContent>(
    emptyLocaleContent("job_simulation")
  );
  const [editInstructionsZh, setEditInstructionsZh] = useState("");
  const [editInstructionsEn, setEditInstructionsEn] = useState("");
  const [editCorrectInputs, setEditCorrectInputs] = useState<
    Record<string, string>
  >({});
  const [editGradingNotes, setEditGradingNotes] = useState("");
  const [editCriteriaText, setEditCriteriaText] = useState("");
  const [isSavingCustom, setIsSavingCustom] = useState(false);

  const samplesBySlot = new Map<WorkSampleSlotIndex, WorkSample>();
  for (const ws of session.work_samples) {
    samplesBySlot.set(ws.slot_index, ws);
  }

  const effectiveSlotCount = isLocked
    ? Math.max(1, Math.min(3, session.work_samples.length || 1))
    : Math.max(1, Math.min(3, Math.max(visibleSlotCount, session.work_samples.length)));
  const visibleSlots = ALL_SLOTS.slice(0, effectiveSlotCount);

  const approvedCount = session.work_samples.filter(
    (ws) => ws.accepted === true
  ).length;
  const canPublish = approvedCount >= 1 && approvedCount <= 3;
  const publishedTotal =
    session.total_samples ||
    session.published_samples?.length ||
    session.work_samples.length ||
    1;

  const candidateRelativePath = `/assess/${session.session_id}`;
  const candidateFullUrl =
    typeof window !== "undefined"
      ? `${window.location.origin}${candidateRelativePath}`
      : candidateRelativePath;

  const handleGenerateAll = async () => {
    setErrorMsg(null);
    setIsGeneratingAll(true);
    try {
      const res = await generateWorkSamples(session.session_id, {
        lang: language,
        count: generateCount,
      });
      setVisibleSlotCount(
        Math.max(1, Math.min(3, res.work_samples.length || generateCount))
      );
      await onSessionUpdated();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : t("errAudit"));
    } finally {
      setIsGeneratingAll(false);
    }
  };

  const handleAddSlot = () => {
    if (isLocked || effectiveSlotCount >= 3) return;
    setVisibleSlotCount(Math.min(3, effectiveSlotCount + 1));
  };

  const handleRemoveSlot = async (slotIndex: WorkSampleSlotIndex) => {
    if (isLocked || effectiveSlotCount <= 1) return;
    setErrorMsg(null);
    const hasSaved = samplesBySlot.has(slotIndex);
    if (!hasSaved) {
      setVisibleSlotCount((prev) => Math.max(1, prev - 1));
      return;
    }
    if (session.work_samples.length <= 1) {
      return;
    }
    setRemovingSlot(slotIndex);
    try {
      const res = await deleteWorkSample(session.session_id, slotIndex);
      setVisibleSlotCount(Math.max(1, Math.min(3, res.work_samples.length)));
      await onSessionUpdated();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : t("errValidation"));
    } finally {
      setRemovingSlot(null);
    }
  };

  const handleRegenerateSingle = async (slotIndex: WorkSampleSlotIndex) => {
    setErrorMsg(null);
    setRegeneratingSlot(slotIndex);
    try {
      await generateWorkSamples(session.session_id, {
        slot_index: slotIndex,
        task_format: selectedRegenFormat[slotIndex],
        lang: language,
      });
      await onSessionUpdated();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : t("errAudit"));
    } finally {
      setRegeneratingSlot(null);
    }
  };

  const handleToggleApprove = async (sample: WorkSample) => {
    setErrorMsg(null);
    setTogglingSlot(sample.slot_index);
    try {
      await updateWorkSample(session.session_id, sample.slot_index, {
        accepted: !sample.accepted,
      });
      await onSessionUpdated();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : t("errValidation"));
    } finally {
      setTogglingSlot(null);
    }
  };

  const openCustomEditor = (slotIndex: WorkSampleSlotIndex) => {
    const existing = samplesBySlot.get(slotIndex);
    const fmt: TaskFormat =
      existing?.task_format || selectedRegenFormat[slotIndex] || "structured_qa";
    setEditFormat(fmt);
    setEditLangTab(language);

    if (existing) {
      setEditZh(JSON.parse(JSON.stringify(existing.zh)));
      setEditEn(JSON.parse(JSON.stringify(existing.en)));
      setEditInstructionsZh(existing.zh.instructions.join("\n"));
      setEditInstructionsEn(existing.en.instructions.join("\n"));
      const corrStrMap: Record<string, string> = {};
      for (const [qid, arr] of Object.entries(
        existing.correct_option_ids || {}
      )) {
        corrStrMap[qid] = arr.join(",");
      }
      setEditCorrectInputs(corrStrMap);
      setEditGradingNotes(existing.grading_notes || "");
      setEditCriteriaText(existing.evaluation_criteria.join("\n"));
    } else {
      const z = emptyLocaleContent(fmt);
      const e = emptyLocaleContent(fmt);
      setEditZh(z);
      setEditEn(e);
      setEditInstructionsZh("");
      setEditInstructionsEn("");
      setEditCorrectInputs({ q1: "A", q2: "B" });
      setEditGradingNotes("");
      setEditCriteriaText("");
    }
    setEditingSlot(slotIndex);
  };

  const handleChangeEditFormat = (nextFmt: TaskFormat) => {
    setEditFormat(nextFmt);
    if (
      nextFmt !== "code_edit" &&
      nextFmt !== "job_simulation" &&
      (editZh.questions || []).length === 0
    ) {
      const p0 = defaultQuestionPair(0, nextFmt);
      const p1 = defaultQuestionPair(1, nextFmt);
      setEditZh({ ...editZh, questions: [p0.zh, p1.zh] });
      setEditEn({ ...editEn, questions: [p0.en, p1.en] });
      if (nextFmt === "multi_select") {
        setEditCorrectInputs({ q1: "A", q2: "B" });
      }
    }
  };

  const handleSyncFromOtherLang = () => {
    if (editLangTab === "en") {
      setEditEn((prev) => ({
        ...prev,
        topic_tag: prev.topic_tag?.trim() || editZh.topic_tag || editZh.summary,
        summary: prev.summary.trim() || editZh.summary || editZh.topic_tag || "",
        title: prev.title.trim() || editZh.title,
        scenario: prev.scenario.trim() || editZh.scenario,
        starter_code: prev.starter_code.trim() || editZh.starter_code,
        artifact_context:
          prev.artifact_context?.trim() || editZh.artifact_context || "",
        response_placeholder:
          prev.response_placeholder?.trim() ||
          editZh.response_placeholder ||
          "",
        questions: (editZh.questions || []).map((zq, idx) => {
          const eq = (prev.questions || [])[idx];
          return {
            ...zq,
            prompt: eq?.prompt?.trim() || zq.prompt,
            placeholder: eq?.placeholder?.trim() || zq.placeholder,
            options: (zq.options || []).map((zo, oIdx) => ({
              id: zo.id,
              label: eq?.options?.[oIdx]?.label?.trim() || zo.label,
            })),
          };
        }),
      }));
      if (!editInstructionsEn.trim()) {
        setEditInstructionsEn(editInstructionsZh);
      }
    } else {
      setEditZh((prev) => ({
        ...prev,
        topic_tag: prev.topic_tag?.trim() || editEn.topic_tag || editEn.summary,
        summary: prev.summary.trim() || editEn.summary || editEn.topic_tag || "",
        title: prev.title.trim() || editEn.title,
        scenario: prev.scenario.trim() || editEn.scenario,
        starter_code: prev.starter_code.trim() || editEn.starter_code,
        artifact_context:
          prev.artifact_context?.trim() || editEn.artifact_context || "",
        response_placeholder:
          prev.response_placeholder?.trim() ||
          editEn.response_placeholder ||
          "",
        questions: (editEn.questions || []).map((eq, idx) => {
          const zq = (prev.questions || [])[idx];
          return {
            ...eq,
            prompt: zq?.prompt?.trim() || eq.prompt,
            placeholder: zq?.placeholder?.trim() || eq.placeholder,
            options: (eq.options || []).map((eo, oIdx) => ({
              id: eo.id,
              label: zq?.options?.[oIdx]?.label?.trim() || eo.label,
            })),
          };
        }),
      }));
      if (!editInstructionsZh.trim()) {
        setEditInstructionsZh(editInstructionsEn);
      }
    }
  };

  const handleSaveCustom = async (e: React.FormEvent) => {
    e.preventDefault();
    if (editingSlot === null) return;

    const zhLines = editInstructionsZh
      .split("\n")
      .map((s) => s.trim())
      .filter(Boolean);
    const enLines = editInstructionsEn
      .split("\n")
      .map((s) => s.trim())
      .filter(Boolean);
    const criteriaLines = editCriteriaText
      .split("\n")
      .map((s) => s.trim())
      .filter(Boolean);

    const finalZhTitle = editZh.title.trim() || editEn.title.trim();
    const finalEnTitle = editEn.title.trim() || editZh.title.trim();
    const finalZhScenario = editZh.scenario.trim() || editEn.scenario.trim();
    const finalEnScenario = editEn.scenario.trim() || editZh.scenario.trim();

    if (!finalZhTitle || !finalZhScenario) {
      setErrorMsg(t("errValidation"));
      return;
    }

    const zhTag =
      (editZh.topic_tag || editZh.summary).trim() ||
      (editEn.topic_tag || editEn.summary).trim();
    const enTag =
      (editEn.topic_tag || editEn.summary).trim() ||
      (editZh.topic_tag || editZh.summary).trim();

    // Mirror blank prompts across ZH/EN questions so both locales stay complete
    const hasQuestions =
      editFormat !== "code_edit" && editFormat !== "job_simulation";
    const baseQsZh = hasQuestions ? editZh.questions || [] : [];
    const baseQsEn = hasQuestions ? editEn.questions || [] : [];
    const qCount = Math.max(baseQsZh.length, baseQsEn.length);
    const syncedQsZh: WorkSampleQuestion[] = [];
    const syncedQsEn: WorkSampleQuestion[] = [];
    const builtCorrectMap: Record<string, string[]> = {};

    for (let i = 0; i < qCount; i++) {
      const zq = baseQsZh[i] || baseQsEn[i];
      const eq = baseQsEn[i] || baseQsZh[i];
      if (!zq || !eq) continue;
      const qid = zq.id || `q${i + 1}`;
      const pZh = zq.prompt.trim() || eq.prompt.trim();
      const pEn = eq.prompt.trim() || zq.prompt.trim();
      if (!pZh) continue;

      if (editFormat === "multi_select") {
        const rawCorr = (editCorrectInputs[qid] || "A")
          .split(/[,;/\s]+/)
          .map((x) => x.trim().toUpperCase())
          .filter(Boolean);
        const corrArr = rawCorr.length > 0 ? rawCorr : ["A"];
        builtCorrectMap[qid] = corrArr;
        const selMode = corrArr.length > 1 ? "multiple" : "single";

        const zOpts = (zq.options || []).map((o, idx) => ({
          id: o.id,
          label:
            o.label.trim() ||
            eq.options?.[idx]?.label?.trim() ||
            `Option ${o.id}`,
        }));
        const eOpts = (eq.options || []).map((o, idx) => ({
          id: o.id,
          label:
            o.label.trim() ||
            zq.options?.[idx]?.label?.trim() ||
            `Option ${o.id}`,
        }));

        syncedQsZh.push({
          id: qid,
          prompt: pZh,
          selection_mode: selMode,
          options: zOpts,
          include_rationale: Boolean(zq.include_rationale),
        });
        syncedQsEn.push({
          id: qid,
          prompt: pEn,
          selection_mode: selMode,
          options: eOpts,
          include_rationale: Boolean(zq.include_rationale),
        });
      } else {
        syncedQsZh.push({
          id: qid,
          prompt: pZh,
          placeholder: zq.placeholder || eq.placeholder || "",
        });
        syncedQsEn.push({
          id: qid,
          prompt: pEn,
          placeholder: eq.placeholder || zq.placeholder || "",
        });
      }
    }

    const builtZh: WorkSampleLocaleContent = {
      topic_tag: zhTag,
      title: finalZhTitle,
      summary: zhTag,
      scenario: finalZhScenario,
      instructions: zhLines.length > 0 ? zhLines : enLines,
      questions: syncedQsZh,
      starter_code:
        editFormat === "code_edit"
          ? editZh.starter_code || editEn.starter_code
          : "",
      artifact_context:
        editFormat === "job_simulation"
          ? (editZh.artifact_context || "").trim() ||
            (editEn.artifact_context || "").trim()
          : "",
      response_placeholder:
        editFormat === "job_simulation"
          ? (editZh.response_placeholder || "").trim() ||
            (editEn.response_placeholder || "").trim()
          : "",
    };
    const builtEn: WorkSampleLocaleContent = {
      topic_tag: enTag,
      title: finalEnTitle,
      summary: enTag,
      scenario: finalEnScenario,
      instructions: enLines.length > 0 ? enLines : zhLines,
      questions: syncedQsEn,
      starter_code:
        editFormat === "code_edit"
          ? editEn.starter_code || editZh.starter_code
          : "",
      artifact_context:
        editFormat === "job_simulation"
          ? (editEn.artifact_context || "").trim() ||
            (editZh.artifact_context || "").trim()
          : "",
      response_placeholder:
        editFormat === "job_simulation"
          ? (editEn.response_placeholder || "").trim() ||
            (editZh.response_placeholder || "").trim()
          : "",
    };

    setErrorMsg(null);
    setIsSavingCustom(true);
    try {
      await updateWorkSample(session.session_id, editingSlot, {
        source: "custom",
        task_format: editFormat,
        accepted: true,
        zh: builtZh,
        en: builtEn,
        correct_option_ids:
          editFormat === "multi_select" ? builtCorrectMap : {},
        grading_notes: editGradingNotes.trim(),
        evaluation_criteria:
          criteriaLines.length > 0 ? criteriaLines : undefined,
      });
      setEditingSlot(null);
      await onSessionUpdated();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : t("errValidation"));
    } finally {
      setIsSavingCustom(false);
    }
  };

  const handlePublish = async () => {
    setErrorMsg(null);
    setIsPublishing(true);
    try {
      await publishSession(session.session_id);
      await onSessionUpdated();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : t("errValidation"));
    } finally {
      setIsPublishing(false);
    }
  };

  const handleCopyLink = async () => {
    try {
      await navigator.clipboard.writeText(candidateFullUrl);
      setCopiedLink(true);
      window.setTimeout(() => setCopiedLink(false), 1800);
    } catch {
      // Ignore clipboard failures
    }
  };

  const activeEditLocale = editLangTab === "zh" ? editZh : editEn;
  const updateActiveEditLocale = (next: WorkSampleLocaleContent) => {
    if (editLangTab === "zh") setEditZh(next);
    else setEditEn(next);
  };

  return (
    <div className="space-y-4 pb-16">
      {/* Studio Header Card */}
      <div className="flex flex-col justify-between gap-4 rounded-lg border border-[#E5E7EB] bg-white p-4 sm:flex-row sm:items-center dark:border-[#2A3342] dark:bg-[#161B22]">
        <div className="max-w-3xl">
          <h2 className="text-sm font-semibold text-[#222222] dark:text-[#F0F4F8]">
            {t("studioTitle")}
          </h2>
          <p className="mt-1 text-xs leading-relaxed text-[#666666] dark:text-[#9BA6B8]">
            {t("studioDesc")}
          </p>
        </div>

        {!isLocked && (
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <label className="inline-flex items-center gap-1.5 text-xs text-[#666666] dark:text-[#9BA6B8]">
              <span>{t("generateCountLabel")}</span>
              <select
                aria-label={t("generateCountLabel")}
                value={generateCount}
                onChange={(e) => setGenerateCount(Number(e.target.value))}
                disabled={isGeneratingAll || regeneratingSlot !== null}
                className="h-9 rounded-[6px] border border-[#E5E7EB] bg-[#F8F9FB] px-2.5 text-xs font-semibold text-[#222222] dark:border-[#2A3342] dark:bg-[#0D1117] dark:text-[#F0F4F8]"
              >
                {[1, 2, 3].map((n) => (
                  <option key={n} value={n}>
                    {t("generateCountOption", { count: n })}
                  </option>
                ))}
              </select>
            </label>

            <button
              type="button"
              onClick={() => void handleGenerateAll()}
              disabled={isGeneratingAll || regeneratingSlot !== null}
              className="inline-flex h-9 shrink-0 items-center gap-2 rounded-[6px] bg-[#0052FF] px-4 text-xs font-semibold text-white transition-colors hover:bg-[#003EE0] disabled:opacity-50"
            >
              {isGeneratingAll ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <RefreshCw className="h-3.5 w-3.5" />
              )}
              <span>
                {t(
                  isGeneratingAll
                    ? "generatingAll3"
                    : session.work_samples.length > 0
                    ? "regenerateAll3Btn"
                    : "generateAll3Btn",
                  { count: generateCount }
                )}
              </span>
            </button>

            {effectiveSlotCount < 3 && (
              <button
                type="button"
                onClick={handleAddSlot}
                disabled={isGeneratingAll || regeneratingSlot !== null}
                className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-[6px] border border-[#BBD2FF] bg-[#F0F5FF] px-3.5 text-xs font-semibold text-[#0052FF] transition-colors hover:bg-[#E1ECFF] disabled:opacity-50 dark:border-[#2B436E] dark:bg-[#17253B] dark:text-[#8AB8FF]"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>{t("addWorkSampleSlotBtn").replace(/^\+\s*/, "")}</span>
              </button>
            )}
          </div>
        )}
      </div>

      {errorMsg && (
        <div
          role="alert"
          className="flex items-start gap-2.5 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-700 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-300"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{localizeError(errorMsg, t)}</span>
        </div>
      )}

      {/* Shareable Candidate Assessment Link Card (Once Published) */}
      {isLocked && (
        <div className="rounded-lg border border-[#BBD2FF] bg-[#F0F5FF] p-4 dark:border-[#2B436E] dark:bg-[#17253B]">
          <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-center">
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <Lock className="h-4 w-4 text-[#0052FF] dark:text-[#7EB0FF]" />
                <h3 className="text-sm font-semibold text-[#0052FF] dark:text-[#8AB8FF]">
                  {t("publishedBannerTitle")}
                </h3>
                <span className="rounded bg-white px-2 py-0.5 text-[11px] font-medium text-[#222222] dark:bg-[#0D1117] dark:text-[#F0F4F8]">
                  {t("candidateTrialsStatus", {
                    used: session.trials_used,
                    max: publishedTotal,
                  })}
                </span>
              </div>
              <p className="mt-1 text-xs text-[#666666] dark:text-[#9BA6B8]">
                {t("publishedBannerDesc", { total: publishedTotal })}
              </p>
              <div className="mt-2.5 inline-flex max-w-full items-center rounded-[6px] border border-[#D6E4FF] bg-white px-3 py-1.5 font-mono text-xs text-[#222222] dark:border-[#2A3342] dark:bg-[#0D1117] dark:text-[#F0F4F8]">
                <span className="truncate">{candidateFullUrl}</span>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={() => void handleCopyLink()}
                className="inline-flex h-9 items-center gap-1.5 rounded-[6px] border border-[#0052FF] bg-white px-3.5 text-xs font-semibold text-[#0052FF] hover:bg-[#F8FAFF] dark:border-[#3B82F6] dark:bg-[#161B22] dark:text-[#8AB8FF]"
              >
                {copiedLink ? (
                  <Check className="h-3.5 w-3.5 text-emerald-600" />
                ) : (
                  <Copy className="h-3.5 w-3.5" />
                )}
                <span>{t(copiedLink ? "linkCopiedBtn" : "copyLinkBtn")}</span>
              </button>

              <a
                href={candidateRelativePath}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex h-9 items-center gap-1.5 rounded-[6px] bg-[#0052FF] px-4 text-xs font-semibold text-white transition-colors hover:bg-[#003EE0]"
              >
                <span>{t("openCandidatePortalBtn")}</span>
                <ExternalLink className="h-3.5 w-3.5" />
              </a>
            </div>
          </div>
        </div>
      )}

      {/* 1 to 3 Ordered Work Sample Cards */}
      <div
        className={`grid grid-cols-1 gap-4 ${
          effectiveSlotCount === 1
            ? "xl:grid-cols-1 max-w-3xl"
            : effectiveSlotCount === 2
            ? "xl:grid-cols-2"
            : "xl:grid-cols-3"
        }`}
      >
        {visibleSlots.map((slotIndex) => {
          const sample = samplesBySlot.get(slotIndex);
          const previewLang = previewLangBySlot[slotIndex] || language;
          const isSlotRegenerating = regeneratingSlot === slotIndex;
          const isSlotRemoving = removingSlot === slotIndex;
          const canRemoveThisSlot =
            !isLocked &&
            effectiveSlotCount > 1 &&
            (!sample || session.work_samples.length > 1);

          if (!sample) {
            return (
              <div
                key={slotIndex}
                className="relative flex min-h-[340px] flex-col items-center justify-center rounded-lg border border-dashed border-[#D1D5DB] bg-white p-6 text-center dark:border-[#2A3342] dark:bg-[#161B22]"
              >
                {canRemoveThisSlot && (
                  <button
                    type="button"
                    onClick={() => void handleRemoveSlot(slotIndex)}
                    disabled={isGeneratingAll || isSlotRegenerating}
                    className="absolute right-3 top-3 inline-flex h-7 items-center gap-1 rounded border border-[#E5E7EB] bg-white px-2 text-[11px] font-medium text-red-600 hover:bg-red-50 dark:border-[#2A3342] dark:bg-[#1C222D] dark:text-red-400"
                  >
                    <Trash2 className="h-3 w-3" />
                    <span>{t("removeWorkSampleSlotBtn")}</span>
                  </button>
                )}

                <span className="rounded bg-[#F4F6F9] px-2.5 py-1 text-xs font-semibold text-[#666666] dark:bg-[#1C222D] dark:text-[#9BA6B8]">
                  {t("slotOptionTitle", { num: slotIndex + 1 })}
                </span>
                <h3 className="mt-3 text-sm font-semibold text-[#222222] dark:text-[#F0F4F8]">
                  {t("slotEmptyTitle", { num: slotIndex + 1 })}
                </h3>
                <p className="mt-1.5 max-w-xs text-xs leading-relaxed text-[#8C95A6]">
                  {t("slotEmptyDesc")}
                </p>

                {!isLocked && (
                  <div className="mt-4 flex flex-col items-center gap-2">
                    <select
                      value={selectedRegenFormat[slotIndex] || "job_simulation"}
                      onChange={(e) =>
                        setSelectedRegenFormat((prev) => ({
                          ...prev,
                          [slotIndex]: e.target.value as TaskFormat,
                        }))
                      }
                      className="h-8 rounded-[6px] border border-[#E5E7EB] bg-[#F8F9FB] px-2.5 text-xs text-[#222222] dark:border-[#2A3342] dark:bg-[#0D1117] dark:text-[#F0F4F8]"
                    >
                      <option value="job_simulation">
                        {t("formatJobSimulation")}
                      </option>
                      <option value="structured_qa">
                        {t("formatStructuredQa")}
                      </option>
                      <option value="multi_select">
                        {t("formatMultiSelect")}
                      </option>
                      <option value="code_edit">{t("formatCodeEdit")}</option>
                    </select>

                    <div className="flex flex-wrap items-center justify-center gap-2">
                      <button
                        type="button"
                        onClick={() => void handleRegenerateSingle(slotIndex)}
                        disabled={isGeneratingAll || isSlotRegenerating}
                        className="inline-flex h-8 items-center gap-1.5 rounded-[6px] bg-[#0052FF] px-3 text-xs font-medium text-white hover:bg-[#003EE0] disabled:opacity-50"
                      >
                        {isSlotRegenerating ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        ) : (
                          <RefreshCw className="h-3.5 w-3.5" />
                        )}
                        <span>
                          {t(
                            isSlotRegenerating
                              ? "regeneratingSlot"
                              : "regenerateSlotBtn"
                          )}
                        </span>
                      </button>

                      <button
                        type="button"
                        onClick={() => openCustomEditor(slotIndex)}
                        disabled={isGeneratingAll || isSlotRegenerating}
                        className="inline-flex h-8 items-center gap-1.5 rounded-[6px] border border-[#E5E7EB] bg-white px-3 text-xs font-medium text-[#222222] hover:bg-[#F4F6F9] dark:border-[#2A3342] dark:bg-[#1C222D] dark:text-[#F0F4F8]"
                      >
                        <Edit3 className="h-3.5 w-3.5" />
                        <span>{t("writeCustomBtn")}</span>
                      </button>
                    </div>
                  </div>
                )}
              </div>
            );
          }

          const content = previewLang === "en" ? sample.en : sample.zh;
          const fmt = sample.task_format || "structured_qa";
          const isCandidateCompletedThis =
            session.status === "completed" &&
            session.selected_sample_id === sample.sample_id;

          return (
            <article
              key={sample.sample_id}
              className={`flex flex-col rounded-lg border bg-white transition-colors dark:bg-[#161B22] ${
                sample.accepted
                  ? "border-emerald-300 dark:border-emerald-800/80"
                  : "border-[#E5E7EB] dark:border-[#2A3342]"
              }`}
            >
              {/* Card Top Meta Header */}
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E5E7EB] px-4 py-3 dark:border-[#2A3342]">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="rounded bg-[#F0F5FF] px-2 py-0.5 text-xs font-semibold text-[#0052FF] dark:bg-[#17253B] dark:text-[#8AB8FF]">
                    {t("slotOptionTitle", { num: slotIndex + 1 })}
                  </span>
                  <span className="inline-flex items-center gap-1 rounded border border-[#BBD2FF] bg-white px-2 py-0.5 text-[11px] font-semibold text-[#0052FF] dark:border-[#2B436E] dark:bg-[#0D1117] dark:text-[#8AB8FF]">
                    {fmt === "job_simulation" ? (
                      <Briefcase className="h-3 w-3" />
                    ) : fmt === "code_edit" ? (
                      <Code2 className="h-3 w-3" />
                    ) : fmt === "multi_select" ? (
                      <ListChecks className="h-3 w-3" />
                    ) : (
                      <MessageSquare className="h-3 w-3" />
                    )}
                    <span>{t(FORMAT_KEYS[fmt])}</span>
                  </span>
                  <span className="rounded border border-[#E5E7EB] bg-[#F8F9FB] px-1.5 py-0.5 text-[10px] text-[#666666] dark:border-[#2A3342] dark:bg-[#1C222D] dark:text-[#9BA6B8]">
                    {t(
                      sample.source === "custom"
                        ? "sourceCustomTag"
                        : "sourceAiTag"
                    )}
                  </span>
                </div>

                <div className="flex items-center gap-1.5">
                  {isCandidateCompletedThis && (
                    <span className="rounded bg-[#0052FF] px-2 py-0.5 text-[11px] font-semibold text-white">
                      {t("chosenOptionBadge", { num: slotIndex + 1 })}
                    </span>
                  )}
                  {sample.accepted ? (
                    <span className="inline-flex items-center gap-1 rounded border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[11px] font-semibold text-emerald-700 dark:border-emerald-900/60 dark:bg-emerald-950/50 dark:text-emerald-300">
                      <CheckCircle2 className="h-3 w-3" />
                      <span>{t("approvedTag")}</span>
                    </span>
                  ) : (
                    <span className="inline-flex items-center rounded border border-amber-200 bg-amber-50 px-2 py-0.5 text-[11px] font-medium text-amber-800 dark:border-amber-900/60 dark:bg-amber-950/50 dark:text-amber-300">
                      {t("pendingApprovalTag")}
                    </span>
                  )}
                  {canRemoveThisSlot && (
                    <button
                      type="button"
                      onClick={() => void handleRemoveSlot(slotIndex)}
                      disabled={isSlotRemoving || isSlotRegenerating || isGeneratingAll}
                      title={t("removeWorkSampleSlotBtn")}
                      aria-label={t("removeWorkSampleSlotBtn")}
                      className="inline-flex h-6 w-6 items-center justify-center rounded border border-[#E5E7EB] bg-white text-[#8C95A6] hover:border-red-200 hover:bg-red-50 hover:text-red-600 disabled:opacity-50 dark:border-[#2A3342] dark:bg-[#1C222D] dark:hover:text-red-400"
                    >
                      {isSlotRemoving ? (
                        <Loader2 className="h-3 w-3 animate-spin" />
                      ) : (
                        <Trash2 className="h-3 w-3" />
                      )}
                    </button>
                  )}
                </div>
              </div>

              {/* Bilingual Prompt Preview Toggle */}
              <div className="flex items-center justify-between gap-2 border-b border-[#E5E7EB] bg-[#F8F9FB] px-4 py-2 dark:border-[#2A3342] dark:bg-[#1C222D]">
                <span className="truncate text-[11px] font-medium text-[#666666] dark:text-[#9BA6B8]">
                  {content.topic_tag || content.summary || t("timeLimitTag")}
                </span>
                <div className="inline-flex shrink-0 rounded border border-[#E5E7EB] bg-white p-0.5 text-[11px] dark:border-[#2A3342] dark:bg-[#0D1117]">
                  <button
                    type="button"
                    onClick={() =>
                      setPreviewLangBySlot((prev) => ({
                        ...prev,
                        [slotIndex]: "zh",
                      }))
                    }
                    className={`rounded px-2 py-0.5 font-medium ${
                      previewLang === "zh"
                        ? "bg-[#0052FF] text-white"
                        : "text-[#666666] dark:text-[#9BA6B8]"
                    }`}
                  >
                    {t("previewLangZh")}
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setPreviewLangBySlot((prev) => ({
                        ...prev,
                        [slotIndex]: "en",
                      }))
                    }
                    className={`rounded px-2 py-0.5 font-medium ${
                      previewLang === "en"
                        ? "bg-[#0052FF] text-white"
                        : "text-[#666666] dark:text-[#9BA6B8]"
                    }`}
                  >
                    {t("previewLangEn")}
                  </button>
                </div>
              </div>

              {/* Card Content */}
              <div className="flex-1 space-y-3 p-4">
                <h3
                  dir="auto"
                  className="text-sm font-semibold leading-snug text-[#222222] dark:text-[#F0F4F8]"
                >
                  {content.title}
                </h3>

                <div>
                  <span className="text-[11px] font-semibold text-[#8C95A6]">
                    {t("scenarioLabel")}
                  </span>
                  <p
                    dir="auto"
                    className="mt-1 text-xs leading-relaxed text-[#666666] dark:text-[#9BA6B8]"
                  >
                    {content.scenario}
                  </p>
                </div>

                {/* Format-Specific Body Preview */}
                {fmt === "job_simulation" ? (
                  <>
                    {content.artifact_context?.trim() && (
                      <div>
                        <span className="text-[11px] font-semibold text-[#8C95A6]">
                          {t("artifactContextLabel")}
                        </span>
                        <pre
                          dir="auto"
                          className="mt-1 max-h-40 overflow-auto whitespace-pre-wrap break-words rounded-[6px] border border-[#D6E4FF] bg-[#F8FAFF] p-2.5 font-sans text-xs leading-relaxed text-[#222222] dark:border-[#2B436E] dark:bg-[#0D1117] dark:text-[#D1D9E6]"
                        >
                          {content.artifact_context}
                        </pre>
                      </div>
                    )}

                    {content.instructions.length > 0 && (
                      <div>
                        <span className="text-[11px] font-semibold text-[#8C95A6]">
                          {t("instructionsLabel")}
                        </span>
                        <ol className="mt-1 space-y-1 text-xs text-[#222222] dark:text-[#D1D9E6]">
                          {content.instructions.map((ins, i) => (
                            <li key={i} className="flex items-start gap-1.5">
                              <span className="font-mono text-[11px] text-[#0052FF] dark:text-[#7EB0FF]">
                                {i + 1}.
                              </span>
                              <span dir="auto" className="leading-relaxed">
                                {ins}
                              </span>
                            </li>
                          ))}
                        </ol>
                      </div>
                    )}
                  </>
                ) : fmt === "code_edit" ? (
                  <>
                    {content.instructions.length > 0 && (
                      <div>
                        <span className="text-[11px] font-semibold text-[#8C95A6]">
                          {t("instructionsLabel")}
                        </span>
                        <ol className="mt-1 space-y-1 text-xs text-[#222222] dark:text-[#D1D9E6]">
                          {content.instructions.map((ins, i) => (
                            <li key={i} className="flex items-start gap-1.5">
                              <span className="font-mono text-[11px] text-[#0052FF] dark:text-[#7EB0FF]">
                                {i + 1}.
                              </span>
                              <span dir="auto" className="leading-relaxed">
                                {ins}
                              </span>
                            </li>
                          ))}
                        </ol>
                      </div>
                    )}

                    {content.starter_code && (
                      <div>
                        <span className="text-[11px] font-semibold text-[#8C95A6]">
                          {t("starterCodeLabel")}
                        </span>
                        <pre className="mt-1 max-h-40 overflow-auto rounded-[6px] border border-[#E5E7EB] bg-[#F8F9FB] p-2.5 font-mono text-[11px] leading-relaxed text-[#222222] dark:border-[#2A3342] dark:bg-[#0D1117] dark:text-[#D1D9E6]">
                          {content.starter_code}
                        </pre>
                      </div>
                    )}
                  </>
                ) : (
                  <div>
                    <span className="text-[11px] font-semibold text-[#8C95A6]">
                      {t("questionsPreviewLabel", {
                        count: (content.questions || []).length,
                      })}
                    </span>
                    <div className="mt-1.5 space-y-2">
                      {(content.questions || []).map((q, qIdx) => {
                        const ansKey = sample.correct_option_ids?.[q.id] || [];
                        return (
                          <div
                            key={q.id}
                            className="rounded-[6px] border border-[#E5E7EB] bg-[#F8F9FB] p-2.5 text-xs dark:border-[#2A3342] dark:bg-[#0D1117]"
                          >
                            <div className="flex flex-wrap items-start justify-between gap-1.5">
                              <p
                                dir="auto"
                                className="font-medium text-[#222222] dark:text-[#F0F4F8]"
                              >
                                <span className="mr-1 font-mono text-[#0052FF] dark:text-[#7EB0FF]">
                                  Q{qIdx + 1}.
                                </span>
                                {q.prompt}
                              </p>
                              {fmt === "multi_select" && ansKey.length > 0 && (
                                <span className="shrink-0 rounded bg-emerald-50 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300">
                                  {t("answerKeyBadge", {
                                    ans: ansKey.join(", "),
                                  })}
                                </span>
                              )}
                            </div>

                            {fmt === "multi_select" && q.options && (
                              <ul className="mt-1.5 space-y-1 text-[11px] text-[#666666] dark:text-[#9BA6B8]">
                                {q.options.map((o) => {
                                  const isRight = ansKey.includes(o.id);
                                  return (
                                    <li
                                      key={o.id}
                                      className={`flex items-start gap-1.5 ${
                                        isRight
                                          ? "font-semibold text-emerald-700 dark:text-emerald-400"
                                          : ""
                                      }`}
                                    >
                                      <span className="font-mono">{o.id}.</span>
                                      <span dir="auto">{o.label}</span>
                                    </li>
                                  );
                                })}
                              </ul>
                            )}

                            {fmt === "multi_select" && q.include_rationale && (
                              <span className="mt-1.5 inline-block text-[10px] text-[#8C95A6]">
                                {t("rationalePromptTag")}
                              </span>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* Recruiter-Only Rubric & Grading Notes */}
                <div className="rounded-[6px] border border-dashed border-[#D1D5DB] bg-[#F8F9FB] p-2.5 dark:border-[#2A3342] dark:bg-[#0D1117]">
                  <span className="block text-[11px] font-semibold text-[#666666] dark:text-[#9BA6B8]">
                    {t("recruiterRubricLabel")}
                  </span>
                  <ul className="mt-1 space-y-1 text-[11px] text-[#666666] dark:text-[#9BA6B8]">
                    {sample.evaluation_criteria.map((crit, idx) => (
                      <li key={idx} className="flex items-start gap-1.5">
                        <span className="mt-1.5 h-1 w-1 shrink-0 rounded-full bg-[#0052FF]" />
                        <span dir="auto">{crit}</span>
                      </li>
                    ))}
                  </ul>
                  {sample.grading_notes && (
                    <p
                      dir="auto"
                      className="mt-1.5 border-t border-[#E5E7EB] pt-1.5 text-[11px] text-[#8C95A6] dark:border-[#2A3342]"
                    >
                      {sample.grading_notes}
                    </p>
                  )}
                </div>
              </div>

              {/* Card Action Footer */}
              {!isLocked && (
                <div className="space-y-2 border-t border-[#E5E7EB] bg-[#F8F9FB] px-4 py-3 dark:border-[#2A3342] dark:bg-[#1C222D]">
                  <div className="flex items-center gap-1.5">
                    <select
                      aria-label={t("fieldFormatLabel")}
                      value={selectedRegenFormat[slotIndex] || fmt}
                      onChange={(e) =>
                        setSelectedRegenFormat((prev) => ({
                          ...prev,
                          [slotIndex]: e.target.value as TaskFormat,
                        }))
                      }
                      disabled={isSlotRegenerating || isGeneratingAll}
                      className="h-8 rounded-[6px] border border-[#E5E7EB] bg-white px-2 text-[11px] font-medium text-[#222222] dark:border-[#2A3342] dark:bg-[#161B22] dark:text-[#F0F4F8]"
                    >
                      <option value="job_simulation">
                        {t("formatJobSimulation")}
                      </option>
                      <option value="structured_qa">
                        {t("formatStructuredQa")}
                      </option>
                      <option value="multi_select">
                        {t("formatMultiSelect")}
                      </option>
                      <option value="code_edit">{t("formatCodeEdit")}</option>
                    </select>

                    <button
                      type="button"
                      onClick={() => void handleRegenerateSingle(slotIndex)}
                      disabled={isSlotRegenerating || isGeneratingAll}
                      className="inline-flex h-8 flex-1 items-center justify-center gap-1 rounded-[6px] border border-[#E5E7EB] bg-white px-2.5 text-xs font-medium text-[#666666] hover:bg-[#F4F6F9] hover:text-[#222222] disabled:opacity-50 dark:border-[#2A3342] dark:bg-[#161B22] dark:text-[#9BA6B8]"
                    >
                      {isSlotRegenerating ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <RefreshCw className="h-3.5 w-3.5" />
                      )}
                      <span>
                        {t(
                          isSlotRegenerating
                            ? "regeneratingSlot"
                            : "regenerateSlotBtn"
                        )}
                      </span>
                    </button>

                    <button
                      type="button"
                      onClick={() => openCustomEditor(slotIndex)}
                      disabled={isSlotRegenerating || isGeneratingAll}
                      className="inline-flex h-8 items-center gap-1 rounded-[6px] border border-[#E5E7EB] bg-white px-2.5 text-xs font-medium text-[#666666] hover:bg-[#F4F6F9] hover:text-[#222222] disabled:opacity-50 dark:border-[#2A3342] dark:bg-[#161B22] dark:text-[#9BA6B8]"
                    >
                      <Edit3 className="h-3.5 w-3.5" />
                      <span>{t("editCustomBtn")}</span>
                    </button>
                  </div>

                  <button
                    type="button"
                    onClick={() => void handleToggleApprove(sample)}
                    disabled={
                      togglingSlot === slotIndex ||
                      isSlotRegenerating ||
                      isGeneratingAll
                    }
                    className={`inline-flex h-8 w-full items-center justify-center gap-1.5 rounded-[6px] px-3 text-xs font-semibold transition-colors ${
                      sample.accepted
                        ? "border border-emerald-300 bg-emerald-600 text-white hover:bg-emerald-700"
                        : "bg-[#0052FF] text-white hover:bg-[#003EE0]"
                    }`}
                  >
                    <Check className="h-3.5 w-3.5" />
                    <span>
                      {t(
                        sample.accepted
                          ? "approvedSampleBtn"
                          : "approveSampleBtn"
                      )}
                    </span>
                  </button>
                </div>
              )}
            </article>
          );
        })}
      </div>

      {/* Sticky Bottom Approval & Publish Bar */}
      {!isLocked && (
        <div className="sticky bottom-3 z-20 flex flex-col justify-between gap-3 rounded-lg border border-[#E5E7EB] bg-white/95 px-5 py-3.5 shadow-md backdrop-blur sm:flex-row sm:items-center dark:border-[#2A3342] dark:bg-[#161B22]/95">
          <div className="flex items-center gap-3">
            <div className="flex items-center gap-1.5">
              {visibleSlots.map((s) => {
                const ok = samplesBySlot.get(s)?.accepted === true;
                return (
                  <span
                    key={s}
                    className={`flex h-6 w-6 items-center justify-center rounded-full text-xs font-semibold ${
                      ok
                        ? "bg-emerald-600 text-white"
                        : "border border-[#D1D5DB] bg-[#F4F6F9] text-[#8C95A6] dark:border-[#2A3342] dark:bg-[#1C222D]"
                    }`}
                  >
                    {ok ? <Check className="h-3.5 w-3.5" /> : s + 1}
                  </span>
                );
              })}
            </div>
            <div>
              <p className="text-xs font-semibold text-[#222222] dark:text-[#F0F4F8]">
                {t("approvalProgressText", {
                  approved: approvedCount,
                  configured: effectiveSlotCount,
                })}
              </p>
              <p className="text-[11px] text-[#8C95A6]">
                {t(
                  canPublish ? "approvalReadyHint" : "approvalIncompleteHint",
                  {
                    approved: approvedCount,
                    switches: Math.max(0, approvedCount - 1),
                  }
                )}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => void handlePublish()}
            disabled={!canPublish || isPublishing}
            className="inline-flex h-9 items-center justify-center gap-2 rounded-[6px] bg-[#0052FF] px-5 text-xs font-semibold text-white transition-colors hover:bg-[#003EE0] disabled:cursor-not-allowed disabled:opacity-50"
          >
            {isPublishing ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Send className="h-3.5 w-3.5" />
            )}
            <span>
              {t(isPublishing ? "publishingBtn" : "publishToCandidateBtn", {
                count: Math.max(1, approvedCount),
              })}
            </span>
          </button>
        </div>
      )}

      {/* Custom Work Sample Adaptive Bilingual Editor Modal */}
      {editingSlot !== null && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="flex max-h-[92vh] w-full max-w-3xl flex-col rounded-lg border border-[#E5E7EB] bg-white shadow-xl dark:border-[#2A3342] dark:bg-[#161B22]">
            <div className="flex items-start justify-between gap-4 border-b border-[#E5E7EB] px-6 py-4 dark:border-[#2A3342]">
              <div>
                <h3 className="text-base font-semibold text-[#222222] dark:text-[#F0F4F8]">
                  {t("editorModalTitle", { num: editingSlot + 1 })}
                </h3>
                <p className="mt-0.5 text-xs text-[#666666] dark:text-[#9BA6B8]">
                  {t("editorModalSubtitle")}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setEditingSlot(null)}
                className="inline-flex h-8 w-8 items-center justify-center rounded-[6px] border border-[#E5E7EB] text-[#666666] hover:bg-[#F4F6F9] dark:border-[#2A3342] dark:text-[#9BA6B8]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form
              onSubmit={(e) => void handleSaveCustom(e)}
              className="flex flex-1 flex-col overflow-hidden"
            >
              {/* Format Picker & Language Tab Bar */}
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E5E7EB] bg-[#F8F9FB] px-6 py-2.5 dark:border-[#2A3342] dark:bg-[#1C222D]">
                <div className="flex flex-wrap items-center gap-2">
                  <select
                    value={editFormat}
                    onChange={(e) =>
                      handleChangeEditFormat(e.target.value as TaskFormat)
                    }
                    className="h-8 rounded-[5px] border border-[#E5E7EB] bg-white px-2.5 text-xs font-semibold text-[#222222] dark:border-[#2A3342] dark:bg-[#161B22] dark:text-[#F0F4F8]"
                  >
                    <option value="job_simulation">
                      {t("formatJobSimulation")}
                    </option>
                    <option value="structured_qa">
                      {t("formatStructuredQa")}
                    </option>
                    <option value="multi_select">
                      {t("formatMultiSelect")}
                    </option>
                    <option value="code_edit">{t("formatCodeEdit")}</option>
                  </select>

                  <button
                    type="button"
                    onClick={() => setEditLangTab("zh")}
                    className={`rounded-[5px] px-3 py-1.5 text-xs font-semibold ${
                      editLangTab === "zh"
                        ? "bg-[#0052FF] text-white"
                        : "bg-white text-[#666666] dark:bg-[#161B22] dark:text-[#9BA6B8]"
                    }`}
                  >
                    {t("editTabZh")}
                  </button>
                  <button
                    type="button"
                    onClick={() => setEditLangTab("en")}
                    className={`rounded-[5px] px-3 py-1.5 text-xs font-semibold ${
                      editLangTab === "en"
                        ? "bg-[#0052FF] text-white"
                        : "bg-white text-[#666666] dark:bg-[#161B22] dark:text-[#9BA6B8]"
                    }`}
                  >
                    {t("editTabEn")}
                  </button>
                </div>

                <button
                  type="button"
                  onClick={handleSyncFromOtherLang}
                  className="text-xs font-medium text-[#0052FF] hover:underline dark:text-[#8AB8FF]"
                >
                  {t("syncFromOtherLangBtn")}
                </button>
              </div>

              <div className="flex-1 space-y-3.5 overflow-y-auto px-6 py-4">
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <label className="mb-1 block text-xs font-medium text-[#222222] dark:text-[#F0F4F8]">
                      {t("fieldTitleLabel")}
                    </label>
                    <input
                      type="text"
                      value={activeEditLocale.title}
                      onChange={(e) =>
                        updateActiveEditLocale({
                          ...activeEditLocale,
                          title: e.target.value,
                        })
                      }
                      className="h-9 w-full rounded-[6px] border border-[#E5E7EB] bg-white px-3 text-sm text-[#222222] focus:border-[#0052FF] focus:outline-none dark:border-[#2A3342] dark:bg-[#0D1117] dark:text-[#F0F4F8]"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-medium text-[#222222] dark:text-[#F0F4F8]">
                      {t("fieldSummaryLabel")}
                    </label>
                    <input
                      type="text"
                      value={
                        activeEditLocale.topic_tag || activeEditLocale.summary
                      }
                      onChange={(e) =>
                        updateActiveEditLocale({
                          ...activeEditLocale,
                          topic_tag: e.target.value,
                          summary: e.target.value,
                        })
                      }
                      className="h-9 w-full rounded-[6px] border border-[#E5E7EB] bg-white px-3 text-sm text-[#222222] focus:border-[#0052FF] focus:outline-none dark:border-[#2A3342] dark:bg-[#0D1117] dark:text-[#F0F4F8]"
                    />
                  </div>
                </div>

                <div>
                  <label className="mb-1 block text-xs font-medium text-[#222222] dark:text-[#F0F4F8]">
                    {t("fieldScenarioLabel")}
                  </label>
                  <textarea
                    rows={2}
                    value={activeEditLocale.scenario}
                    onChange={(e) =>
                      updateActiveEditLocale({
                        ...activeEditLocale,
                        scenario: e.target.value,
                      })
                    }
                    className="w-full rounded-[6px] border border-[#E5E7EB] bg-white p-2.5 text-sm text-[#222222] focus:border-[#0052FF] focus:outline-none dark:border-[#2A3342] dark:bg-[#0D1117] dark:text-[#F0F4F8]"
                  />
                </div>

                {editFormat === "job_simulation" ? (
                  <>
                    <div>
                      <label className="mb-1 block text-xs font-medium text-[#222222] dark:text-[#F0F4F8]">
                        {t("fieldArtifactContextLabel")}
                      </label>
                      <textarea
                        rows={4}
                        value={activeEditLocale.artifact_context || ""}
                        placeholder={t("fieldArtifactContextPlaceholder")}
                        onChange={(e) =>
                          updateActiveEditLocale({
                            ...activeEditLocale,
                            artifact_context: e.target.value,
                          })
                        }
                        className="w-full rounded-[6px] border border-[#E5E7EB] bg-[#F8F9FB] p-2.5 text-xs leading-relaxed text-[#222222] focus:border-[#0052FF] focus:outline-none dark:border-[#2A3342] dark:bg-[#0D1117] dark:text-[#F0F4F8]"
                      />
                    </div>

                    <div>
                      <label className="mb-1 block text-xs font-medium text-[#222222] dark:text-[#F0F4F8]">
                        {t("fieldInstructionsLabel")}
                      </label>
                      <textarea
                        rows={2}
                        value={
                          editLangTab === "zh"
                            ? editInstructionsZh
                            : editInstructionsEn
                        }
                        onChange={(e) =>
                          editLangTab === "zh"
                            ? setEditInstructionsZh(e.target.value)
                            : setEditInstructionsEn(e.target.value)
                        }
                        className="w-full rounded-[6px] border border-[#E5E7EB] bg-white p-2.5 text-sm text-[#222222] focus:border-[#0052FF] focus:outline-none dark:border-[#2A3342] dark:bg-[#0D1117] dark:text-[#F0F4F8]"
                      />
                    </div>

                    <div>
                      <label className="mb-1 block text-xs font-medium text-[#222222] dark:text-[#F0F4F8]">
                        {t("fieldResponsePlaceholderLabel")}
                      </label>
                      <input
                        type="text"
                        value={activeEditLocale.response_placeholder || ""}
                        placeholder={t("fieldResponsePlaceholderHint")}
                        onChange={(e) =>
                          updateActiveEditLocale({
                            ...activeEditLocale,
                            response_placeholder: e.target.value,
                          })
                        }
                        className="h-9 w-full rounded-[6px] border border-[#E5E7EB] bg-white px-3 text-xs text-[#222222] focus:border-[#0052FF] focus:outline-none dark:border-[#2A3342] dark:bg-[#0D1117] dark:text-[#F0F4F8]"
                      />
                    </div>
                  </>
                ) : editFormat === "code_edit" ? (
                  <>
                    <div>
                      <label className="mb-1 block text-xs font-medium text-[#222222] dark:text-[#F0F4F8]">
                        {t("fieldInstructionsLabel")}
                      </label>
                      <textarea
                        rows={2}
                        value={
                          editLangTab === "zh"
                            ? editInstructionsZh
                            : editInstructionsEn
                        }
                        onChange={(e) =>
                          editLangTab === "zh"
                            ? setEditInstructionsZh(e.target.value)
                            : setEditInstructionsEn(e.target.value)
                        }
                        className="w-full rounded-[6px] border border-[#E5E7EB] bg-white p-2.5 text-sm text-[#222222] focus:border-[#0052FF] focus:outline-none dark:border-[#2A3342] dark:bg-[#0D1117] dark:text-[#F0F4F8]"
                      />
                    </div>

                    <div>
                      <label className="mb-1 block text-xs font-medium text-[#222222] dark:text-[#F0F4F8]">
                        {t("fieldStarterCodeLabel")}
                      </label>
                      <textarea
                        rows={8}
                        value={activeEditLocale.starter_code}
                        onChange={(e) =>
                          updateActiveEditLocale({
                            ...activeEditLocale,
                            starter_code: e.target.value,
                          })
                        }
                        className="w-full rounded-[6px] border border-[#E5E7EB] bg-[#F8F9FB] p-2.5 font-mono text-xs text-[#222222] focus:border-[#0052FF] focus:outline-none dark:border-[#2A3342] dark:bg-[#0D1117] dark:text-[#F0F4F8]"
                      />
                    </div>
                  </>
                ) : (
                  <div className="space-y-3">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-semibold text-[#222222] dark:text-[#F0F4F8]">
                        {t("fieldQuestionsSectionLabel")}
                      </span>
                      {(activeEditLocale.questions || []).length < 3 && (
                        <button
                          type="button"
                          onClick={() => {
                            const nextIdx = (editZh.questions || []).length;
                            const pair = defaultQuestionPair(
                              nextIdx,
                              editFormat
                            );
                            setEditZh({
                              ...editZh,
                              questions: [...(editZh.questions || []), pair.zh],
                            });
                            setEditEn({
                              ...editEn,
                              questions: [...(editEn.questions || []), pair.en],
                            });
                            setEditCorrectInputs((prev) => ({
                              ...prev,
                              [pair.zh.id]: "A",
                            }));
                          }}
                          className="inline-flex items-center gap-1 text-xs font-semibold text-[#0052FF] hover:underline dark:text-[#8AB8FF]"
                        >
                          <Plus className="h-3.5 w-3.5" />
                          <span>{t("addQuestionBtn").replace(/^\+\s*/, "")}</span>
                        </button>
                      )}
                    </div>

                    {(activeEditLocale.questions || []).map((q, qIdx) => (
                      <div
                        key={q.id}
                        className="space-y-2.5 rounded-lg border border-[#E5E7EB] bg-[#F8F9FB] p-3.5 dark:border-[#2A3342] dark:bg-[#0D1117]"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-mono text-xs font-bold text-[#0052FF] dark:text-[#7EB0FF]">
                            Q{qIdx + 1} ({q.id})
                          </span>
                          {(activeEditLocale.questions || []).length > 1 && (
                            <button
                              type="button"
                              onClick={() => {
                                setEditZh({
                                  ...editZh,
                                  questions: (editZh.questions || []).filter(
                                    (_, idx) => idx !== qIdx
                                  ),
                                });
                                setEditEn({
                                  ...editEn,
                                  questions: (editEn.questions || []).filter(
                                    (_, idx) => idx !== qIdx
                                  ),
                                });
                              }}
                              className="inline-flex items-center gap-1 text-[11px] text-red-600 hover:underline dark:text-red-400"
                            >
                              <Trash2 className="h-3 w-3" />
                              <span>{t("removeQuestionBtn")}</span>
                            </button>
                          )}
                        </div>

                        <input
                          type="text"
                          value={q.prompt}
                          placeholder={t("questionPromptPlaceholder")}
                          onChange={(e) => {
                            const updated = [
                              ...(activeEditLocale.questions || []),
                            ];
                            updated[qIdx] = { ...q, prompt: e.target.value };
                            updateActiveEditLocale({
                              ...activeEditLocale,
                              questions: updated,
                            });
                          }}
                          className="h-8 w-full rounded border border-[#E5E7EB] bg-white px-2.5 text-xs text-[#222222] dark:border-[#2A3342] dark:bg-[#161B22] dark:text-[#F0F4F8]"
                        />

                        {editFormat === "multi_select" ? (
                          <>
                            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                              {(q.options || []).map((opt, oIdx) => (
                                <div
                                  key={opt.id}
                                  className="flex items-center gap-1.5"
                                >
                                  <span className="font-mono text-xs font-semibold text-[#666666] dark:text-[#9BA6B8]">
                                    {opt.id}.
                                  </span>
                                  <input
                                    type="text"
                                    value={opt.label}
                                    onChange={(e) => {
                                      const nextOpts = [...(q.options || [])];
                                      nextOpts[oIdx] = {
                                        ...opt,
                                        label: e.target.value,
                                      };
                                      const nextQs = [
                                        ...(activeEditLocale.questions || []),
                                      ];
                                      nextQs[qIdx] = {
                                        ...q,
                                        options: nextOpts,
                                      };
                                      updateActiveEditLocale({
                                        ...activeEditLocale,
                                        questions: nextQs,
                                      });
                                    }}
                                    className="h-8 flex-1 rounded border border-[#E5E7EB] bg-white px-2 text-xs text-[#222222] dark:border-[#2A3342] dark:bg-[#161B22] dark:text-[#F0F4F8]"
                                  />
                                </div>
                              ))}
                            </div>

                            <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                              <div className="flex items-center gap-2">
                                <span className="text-[11px] font-medium text-[#666666] dark:text-[#9BA6B8]">
                                  {t("correctOptionsLabel")}:
                                </span>
                                <input
                                  type="text"
                                  value={editCorrectInputs[q.id] || "A"}
                                  onChange={(e) =>
                                    setEditCorrectInputs((prev) => ({
                                      ...prev,
                                      [q.id]: e.target.value,
                                    }))
                                  }
                                  className="h-7 w-24 rounded border border-[#E5E7EB] bg-white px-2 font-mono text-xs text-[#222222] dark:border-[#2A3342] dark:bg-[#161B22] dark:text-[#F0F4F8]"
                                />
                              </div>

                              <label className="inline-flex items-center gap-1.5 text-[11px] text-[#666666] dark:text-[#9BA6B8]">
                                <input
                                  type="checkbox"
                                  checked={Boolean(q.include_rationale)}
                                  onChange={(e) => {
                                    const checked = e.target.checked;
                                    const zQs = [...(editZh.questions || [])];
                                    const eQs = [...(editEn.questions || [])];
                                    if (zQs[qIdx])
                                      zQs[qIdx] = {
                                        ...zQs[qIdx],
                                        include_rationale: checked,
                                      };
                                    if (eQs[qIdx])
                                      eQs[qIdx] = {
                                        ...eQs[qIdx],
                                        include_rationale: checked,
                                      };
                                    setEditZh({ ...editZh, questions: zQs });
                                    setEditEn({ ...editEn, questions: eQs });
                                  }}
                                />
                                <span>{t("includeRationaleToggle")}</span>
                              </label>
                            </div>
                          </>
                        ) : (
                          <div>
                            <label className="mb-0.5 block text-[11px] text-[#8C95A6]">
                              {t("questionPlaceholderLabel")}
                            </label>
                            <input
                              type="text"
                              value={q.placeholder || ""}
                              onChange={(e) => {
                                const updated = [
                                  ...(activeEditLocale.questions || []),
                                ];
                                updated[qIdx] = {
                                  ...q,
                                  placeholder: e.target.value,
                                };
                                updateActiveEditLocale({
                                  ...activeEditLocale,
                                  questions: updated,
                                });
                              }}
                              className="h-8 w-full rounded border border-[#E5E7EB] bg-white px-2.5 text-xs text-[#222222] dark:border-[#2A3342] dark:bg-[#161B22] dark:text-[#F0F4F8]"
                            />
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                )}

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <label className="mb-1 block text-xs font-medium text-[#222222] dark:text-[#F0F4F8]">
                      {t("fieldRubricLabel")}
                    </label>
                    <textarea
                      rows={3}
                      value={editCriteriaText}
                      onChange={(e) => setEditCriteriaText(e.target.value)}
                      className="w-full rounded-[6px] border border-[#E5E7EB] bg-white p-2.5 text-xs text-[#222222] focus:border-[#0052FF] focus:outline-none dark:border-[#2A3342] dark:bg-[#0D1117] dark:text-[#F0F4F8]"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-medium text-[#222222] dark:text-[#F0F4F8]">
                      {t("fieldGradingNotesLabel")}
                    </label>
                    <textarea
                      rows={3}
                      value={editGradingNotes}
                      onChange={(e) => setEditGradingNotes(e.target.value)}
                      className="w-full rounded-[6px] border border-[#E5E7EB] bg-white p-2.5 text-xs text-[#222222] focus:border-[#0052FF] focus:outline-none dark:border-[#2A3342] dark:bg-[#0D1117] dark:text-[#F0F4F8]"
                    />
                  </div>
                </div>
              </div>

              <div className="flex items-center justify-end gap-2.5 border-t border-[#E5E7EB] bg-[#F8F9FB] px-6 py-3 dark:border-[#2A3342] dark:bg-[#1C222D]">
                <button
                  type="button"
                  onClick={() => setEditingSlot(null)}
                  disabled={isSavingCustom}
                  className="inline-flex h-9 items-center rounded-[6px] border border-[#E5E7EB] bg-white px-4 text-xs font-medium text-[#666666] hover:bg-[#F4F6F9] dark:border-[#2A3342] dark:bg-[#161B22] dark:text-[#9BA6B8]"
                >
                  {t("cancelBtn")}
                </button>
                <button
                  type="submit"
                  disabled={isSavingCustom}
                  className="inline-flex h-9 items-center gap-1.5 rounded-[6px] bg-[#0052FF] px-5 text-xs font-semibold text-white hover:bg-[#003EE0] disabled:opacity-50"
                >
                  {isSavingCustom && (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  )}
                  <span>
                    {t(isSavingCustom ? "savingBtn" : "saveAndApproveBtn")}
                  </span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
