import { useEffect, useState, useRef } from "react";
import { Loader2, Sparkles, X, Check, ArrowRight, Info, AlertTriangle } from "lucide-react";
import { toast } from "sonner";
import { useTranslations } from "@/i18n/compat/client";
import { Streamdown } from "streamdown";
import "streamdown/styles.css";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetDescription,
} from "@/components/ui/sheet-no-overlay";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { ScrollArea } from "@/components/ui/scroll-area";
import { useAIConfigStore } from "@/store/useAIConfigStore";
import { useResumeStore } from "@/store/useResumeStore";
import { useAIConfiguration } from "@/hooks/useAIConfiguration";
import type { ResumeData } from "@/types/resume";
import { generateUUID } from "@/utils/uuid";
import { cn } from "@/lib/utils";
import { motion, AnimatePresence } from "framer-motion";

interface TailorResult {
  skillContent: string;
  selfEvaluationContent: string;
  experienceUpdates: Array<{
    id: string;
    company: string;
    position: string;
    date: string;
    details: string;
  }>;
  projectUpdates: Array<{
    id: string;
    name: string;
    role: string;
    date: string;
    description: string;
  }>;
  newExperience: Array<{
    company: string;
    position: string;
    date: string;
    details: string;
  }>;
  newProjects: Array<{
    name: string;
    role: string;
    date: string;
    description: string;
  }>;
}

export function AITailorDrawer() {
  const t = useTranslations("aiTailorDialog");
  const { activeResume, updateResume } = useResumeStore();
  const { checkConfiguration } = useAIConfiguration();
  const {
    selectedModel,
    doubaoApiKey,
    doubaoModelId,
    deepseekApiKey,
    deepseekModelId,
    openaiApiKey,
    openaiModelId,
    openaiApiEndpoint,
    geminiApiKey,
    geminiModelId,
    allowFictionalHistory,
    setAllowFictionalHistory,
  } = useAIConfigStore();

  const [isOpen, setIsOpen] = useState(false);
  const [jobDescription, setJobDescription] = useState("");
  const [isOptimizing, setIsOptimizing] = useState(false);
  const [tailorResult, setTailorResult] = useState<TailorResult | null>(null);
  const [appliedItems, setAppliedItems] = useState<Record<string, boolean>>({});
  const [isPreviewMode, setIsPreviewMode] = useState(true);
  const [activeRecordId, setActiveRecordId] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<"optimize" | "history" | "jds">("optimize");
  const [newJdTitle, setNewJdTitle] = useState("");
  const [newJdContent, setNewJdContent] = useState("");
  const [isAddingJd, setIsAddingJd] = useState(false);

  const originalResumeRef = useRef<ResumeData | null>(null);
  const newExpIdsRef = useRef<string[]>([]);
  const newProjIdsRef = useRef<string[]>([]);

  // Load cached JD from localStorage
  useEffect(() => {
    if (activeResume) {
      const cached = localStorage.getItem(`magic-resume:tailor-jd:${activeResume.id}`);
      if (cached) {
        setJobDescription(cached);
      } else {
        setJobDescription("");
      }
    }
  }, [activeResume?.id]);

  const handleJdChange = (val: string) => {
    setJobDescription(val);
    if (activeResume) {
      localStorage.setItem(`magic-resume:tailor-jd:${activeResume.id}`, val);
    }
  };

  useEffect(() => {
    const handleOpenDrawer = () => setIsOpen(true);
    document.addEventListener("open-tailor-drawer", handleOpenDrawer);
    return () => {
      document.removeEventListener("open-tailor-drawer", handleOpenDrawer);
    };
  }, []);

  const restoreOriginal = () => {
    if (originalResumeRef.current && activeResume) {
      updateResume(originalResumeRef.current.id, originalResumeRef.current);
    }
    originalResumeRef.current = null;
    setTailorResult(null);
    setAppliedItems({});
    setIsPreviewMode(true);
  };

  const handleOpenChange = (open: boolean) => {
    if (!open && !isOptimizing) {
      restoreOriginal();
      setIsOpen(false);
    }
  };

  useEffect(() => {
    if (isOpen) {
      if (activeResume && !originalResumeRef.current) {
        originalResumeRef.current = JSON.parse(JSON.stringify(activeResume));
      }
    } else {
      if (originalResumeRef.current && activeResume) {
        updateResume(originalResumeRef.current.id, originalResumeRef.current);
        originalResumeRef.current = null;
      }
      setTailorResult(null);
      setAppliedItems({});
    }
  }, [isOpen]);

  const getPolishErrorMessage = async (response: Response) => {
    const fallback = `${t("error.polishFailed")} (${response.status})`;
    try {
      const contentType = response.headers.get("content-type") || "";
      const rawText = await response.text();

      if (!rawText) {
        if (response.status === 401) {
          return "认证失败（401），请检查 API Key、模型和 API Endpoint 配置。";
        }
        return fallback;
      }

      if (contentType.includes("application/json") || rawText.startsWith("{")) {
        const data = JSON.parse(rawText) as {
          error?: string | { message?: string };
          message?: string;
        };

        if (typeof data.error === "string" && data.error.trim()) {
          return data.error.trim();
        }
        if (typeof data.error === "object" && data.error?.message?.trim()) {
          return data.error.message.trim();
        }
        if (data.message?.trim()) {
          return data.message.trim();
        }
      } else if (rawText.trim()) {
        return rawText.trim();
      }
    } catch {}

    if (response.status === 401) {
      return "认证失败（401），请检查 API Key、模型和 API Endpoint 配置。";
    }

    return fallback;
  };

  const syncPreviewState = (appliedMap: Record<string, boolean>, isPreview: boolean) => {
    if (!originalResumeRef.current || !activeResume) return;

    const updatedResume = JSON.parse(JSON.stringify(originalResumeRef.current));

    if (!tailorResult) {
      updateResume(activeResume.id, updatedResume);
      return;
    }

    // 1. 自我评价
    if (tailorResult.selfEvaluationContent) {
      const isApplied = appliedMap["selfEvaluation"];
      if (isApplied) {
        updatedResume.selfEvaluationContent = tailorResult.selfEvaluationContent;
      } else if (isPreview) {
        updatedResume.selfEvaluationContent = `<span class="ai-tailor-highlight">${tailorResult.selfEvaluationContent}</span>`;
      } else {
        updatedResume.selfEvaluationContent = originalResumeRef.current.selfEvaluationContent || "";
      }
    }

    // 2. 专业技能
    if (tailorResult.skillContent) {
      const isApplied = appliedMap["skill"];
      if (isApplied) {
        updatedResume.skillContent = tailorResult.skillContent;
      } else if (isPreview) {
        updatedResume.skillContent = `<span class="ai-tailor-highlight">${tailorResult.skillContent}</span>`;
      } else {
        updatedResume.skillContent = originalResumeRef.current.skillContent || "";
      }
    }

    // 3. 工作经历
    if (tailorResult.experienceUpdates && Array.isArray(tailorResult.experienceUpdates)) {
      updatedResume.experience = (updatedResume.experience || []).map((exp: any) => {
        const update = tailorResult.experienceUpdates.find((u) => u.id === exp.id);
        if (update) {
          const key = `exp-update-${exp.id}`;
          const isApplied = appliedMap[key];
          if (isApplied) {
            return {
              ...exp,
              position: update.position || exp.position,
              details: update.details || exp.details,
            };
          } else if (isPreview) {
            return {
              ...exp,
              position: update.position ? `<span class="ai-tailor-highlight">${update.position}</span>` : exp.position,
              details: update.details ? `<span class="ai-tailor-highlight">${update.details}</span>` : exp.details,
            };
          }
        }
        return exp;
      });
    }

    // 4. 项目经历
    if (tailorResult.projectUpdates && Array.isArray(tailorResult.projectUpdates)) {
      updatedResume.projects = (updatedResume.projects || []).map((proj: any) => {
        const update = tailorResult.projectUpdates.find((u) => u.id === proj.id);
        if (update) {
          const key = `proj-update-${proj.id}`;
          const isApplied = appliedMap[key];
          if (isApplied) {
            return {
              ...proj,
              role: update.role || proj.role,
              description: update.description || proj.description,
            };
          } else if (isPreview) {
            return {
              ...proj,
              role: update.role ? `<span class="ai-tailor-highlight">${update.role}</span>` : proj.role,
              description: update.description ? `<span class="ai-tailor-highlight">${update.description}</span>` : proj.description,
            };
          }
        }
        return proj;
      });
    }

    // 5. 新增工作经历 (fictional)
    if (allowFictionalHistory && tailorResult.newExperience && Array.isArray(tailorResult.newExperience)) {
      tailorResult.newExperience.forEach((newExp, idx) => {
        const key = `exp-new-${idx}`;
        const isApplied = appliedMap[key];
        const stableId = newExpIdsRef.current[idx] || generateUUID();

        if (isApplied) {
          updatedResume.experience.push({
            id: stableId,
            company: newExp.company,
            position: newExp.position,
            date: newExp.date,
            details: newExp.details,
            visible: true,
          });
        } else if (isPreview) {
          updatedResume.experience.push({
            id: stableId,
            company: `<span class="ai-tailor-highlight">✨(AI) ${newExp.company}</span>`,
            position: `<span class="ai-tailor-highlight">${newExp.position}</span>`,
            date: `<span class="ai-tailor-highlight">${newExp.date}</span>`,
            details: `<span class="ai-tailor-highlight">${newExp.details}</span>`,
            visible: true,
          });
        }
      });
    }

    // 6. 新增项目经历 (fictional)
    if (allowFictionalHistory && tailorResult.newProjects && Array.isArray(tailorResult.newProjects)) {
      tailorResult.newProjects.forEach((newProj, idx) => {
        const key = `proj-new-${idx}`;
        const isApplied = appliedMap[key];
        const stableId = newProjIdsRef.current[idx] || generateUUID();

        if (isApplied) {
          updatedResume.projects.push({
            id: stableId,
            name: newProj.name,
            role: newProj.role,
            date: newProj.date,
            description: newProj.description,
            visible: true,
          });
        } else if (isPreview) {
          updatedResume.projects.push({
            id: stableId,
            name: `<span class="ai-tailor-highlight">✨(AI) ${newProj.name}</span>`,
            role: `<span class="ai-tailor-highlight">${newProj.role}</span>`,
            date: `<span class="ai-tailor-highlight">${newProj.date}</span>`,
            description: `<span class="ai-tailor-highlight">${newProj.description}</span>`,
            visible: true,
          });
        }
      });
    }

    updateResume(activeResume.id, updatedResume);
  };

  const updateRecordAppliedItemsInStore = (recordId: string, nextApplied: Record<string, boolean>) => {
    if (!activeResume || !recordId) return;
    const currentHistory = activeResume.aiTailorHistory || [];
    const updatedHistory = currentHistory.map((r) => {
      if (r.id === recordId) {
        return { ...r, appliedItems: nextApplied };
      }
      return r;
    });
    updateResume(activeResume.id, { aiTailorHistory: updatedHistory });
  };

  const handleOptimize = async () => {
    if (!jobDescription.trim()) {
      toast.error(t("toast.emptyJd"));
      return;
    }

    if (!checkConfiguration()) {
      return;
    }

    if (!activeResume) return;

    try {
      setIsOptimizing(true);
      setTailorResult(null);
      setAppliedItems({});
      setIsPreviewMode(true);

      // Back up original resume before we optimize
      if (!originalResumeRef.current) {
        originalResumeRef.current = JSON.parse(JSON.stringify(activeResume));
      }

      const apiKey =
        selectedModel === "doubao"
          ? doubaoApiKey
          : selectedModel === "openai"
            ? openaiApiKey
            : selectedModel === "gemini"
              ? geminiApiKey
              : deepseekApiKey;
      const modelId =
        selectedModel === "doubao"
          ? doubaoModelId
          : selectedModel === "openai"
            ? openaiModelId
            : selectedModel === "gemini"
              ? geminiModelId
              : deepseekModelId;

      const modelConfig = useAIConfigStore.getState().selectedModel;
      const defaultModel = selectedModel === "deepseek" ? "deepseek-chat" : modelId;

      const response = await fetch("/api/tailor", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          apiKey,
          apiEndpoint: selectedModel === "openai" ? openaiApiEndpoint : undefined,
          model: defaultModel,
          modelType: selectedModel,
          resumeData: originalResumeRef.current,
          jobDescription,
          allowFictional: allowFictionalHistory,
        }),
      });

      if (!response.ok) {
        const errorMessage = await getPolishErrorMessage(response);
        throw new Error(errorMessage);
      }

      const result = await response.json();
      let content = "";
      if (selectedModel === "gemini") {
        content = result.choices?.[0]?.message?.content || "";
      } else {
        content = result.choices?.[0]?.message?.content || "";
      }

      // 清洗可能存在的 markdown 代码包裹
      let cleanedContent = content.trim();
      if (cleanedContent.startsWith("```json")) {
        cleanedContent = cleanedContent.replace(/^```json/, "").replace(/```$/, "");
      } else if (cleanedContent.startsWith("```")) {
        cleanedContent = cleanedContent.replace(/^```/, "").replace(/```$/, "");
      }

      const parsedResult = JSON.parse(cleanedContent) as TailorResult;
      setTailorResult(parsedResult);

      const expIds = (parsedResult.newExperience || []).map(() => generateUUID());
      const projIds = (parsedResult.newProjects || []).map(() => generateUUID());
      newExpIdsRef.current = expIds;
      newProjIdsRef.current = projIds;

      const recordId = generateUUID();
      setActiveRecordId(recordId);

      // Create history record
      const newRecord = {
        id: recordId,
        jdContent: jobDescription.trim(),
        timestamp: new Date().toLocaleString(),
        tailorResult: parsedResult,
        appliedItems: {},
        originalResumeState: JSON.parse(JSON.stringify(originalResumeRef.current)),
        newExpIds: expIds,
        newProjIds: projIds,
        allowFictional: allowFictionalHistory
      };

      const currentHistory = activeResume.aiTailorHistory || [];
      const updatedHistory = [newRecord, ...currentHistory];

      // Auto cache JD
      const currentJds = activeResume.aiTailorJds || [];
      let updatedJds = currentJds;
      if (!currentJds.some((j) => j.content === jobDescription.trim())) {
        const snippet = jobDescription.trim().slice(0, 15) + (jobDescription.trim().length > 15 ? "..." : "");
        const title = snippet.split("\n")[0] || "未命名 JD";
        updatedJds = [
          {
            id: generateUUID(),
            title,
            content: jobDescription.trim(),
            createdAt: new Date().toLocaleString(),
          },
          ...currentJds,
        ];
      }

      updateResume(activeResume.id, {
        aiTailorHistory: updatedHistory,
        aiTailorJds: updatedJds
      });

      // Sync the initial preview immediately
      syncPreviewState({}, true);
    } catch (error) {
      console.error("Optimizing error:", error);
      toast.error(error instanceof Error ? error.message : "优化生成失败，请重试");
    } finally {
      setIsOptimizing(false);
    }
  };

  const handleApplySingle = (key: string) => {
    const nextApplied = { ...appliedItems, [key]: true };
    setAppliedItems(nextApplied);
    syncPreviewState(nextApplied, isPreviewMode);
    if (activeRecordId) {
      updateRecordAppliedItemsInStore(activeRecordId, nextApplied);
    }
    toast.success("已采纳该优化项");
  };

  const handleCancelSingle = (key: string) => {
    const nextApplied = { ...appliedItems, [key]: false };
    setAppliedItems(nextApplied);
    syncPreviewState(nextApplied, isPreviewMode);
    if (activeRecordId) {
      updateRecordAppliedItemsInStore(activeRecordId, nextApplied);
    }
    toast.success("已取消采纳，恢复预览高亮");
  };

  const getAllKeys = (result: TailorResult | null): string[] => {
    if (!result) return [];
    const keys: string[] = [];
    if (result.selfEvaluationContent) keys.push("selfEvaluation");
    if (result.skillContent) keys.push("skill");
    
    if (result.experienceUpdates) {
      result.experienceUpdates.forEach((u) => keys.push(`exp-update-${u.id}`));
    }
    if (result.projectUpdates) {
      result.projectUpdates.forEach((u) => keys.push(`proj-update-${u.id}`));
    }
    if (allowFictionalHistory) {
      if (result.newExperience) {
        result.newExperience.forEach((_, idx) => keys.push(`exp-new-${idx}`));
      }
      if (result.newProjects) {
        result.newProjects.forEach((_, idx) => keys.push(`proj-new-${idx}`));
      }
    }
    return keys;
  };

  const handleApplyAll = () => {
    if (!tailorResult) return;
    const allKeys = getAllKeys(tailorResult);
    const newApplied: Record<string, boolean> = {};
    allKeys.forEach((k) => {
      newApplied[k] = true;
    });
    setAppliedItems(newApplied);
    syncPreviewState(newApplied, isPreviewMode);
    if (activeRecordId) {
      updateRecordAppliedItemsInStore(activeRecordId, newApplied);
    }
    toast.success("已一键应用所有优化项到预览");
  };

  const handleResetAll = () => {
    if (!tailorResult) return;
    const newApplied: Record<string, boolean> = {};
    setAppliedItems(newApplied);
    syncPreviewState(newApplied, isPreviewMode);
    if (activeRecordId) {
      updateRecordAppliedItemsInStore(activeRecordId, newApplied);
    }
    toast.success("已一键撤回所有优化项");
  };

  const handleDiscardAll = () => {
    restoreOriginal();
    toast.info("已放弃本次优化并恢复原状");
  };

  const handleSaveAll = () => {
    if (!tailorResult || !activeResume) return;
    syncPreviewState(appliedItems, false);
    
    if (activeRecordId) {
      const currentHistory = activeResume.aiTailorHistory || [];
      const updatedHistory = currentHistory.map((r) => {
        if (r.id === activeRecordId) {
          return { ...r, appliedItems };
        }
        return r;
      });
      updateResume(activeResume.id, { aiTailorHistory: updatedHistory });
    }

    originalResumeRef.current = null;
    setActiveRecordId(null);
    setIsOpen(false);
    setTailorResult(null);
    setAppliedItems({});
    toast.success("已成功应用并保存优化内容！");
  };

  const handleTogglePreview = (checked: boolean) => {
    setIsPreviewMode(checked);
    syncPreviewState(appliedItems, checked);
  };

  const handleLoadRecord = (record: any) => {
    if (!activeResume) return;
    setTailorResult(record.tailorResult);
    setAppliedItems(record.appliedItems || {});
    newExpIdsRef.current = record.newExpIds || [];
    newProjIdsRef.current = record.newProjIds || [];
    originalResumeRef.current = record.originalResumeState;
    setActiveRecordId(record.id);
    setIsPreviewMode(true);
    
    syncPreviewState(record.appliedItems || {}, true);
    toast.success("已加载历史优化记录并开启预览");
  };

  const handleRollbackRecord = (record: any) => {
    if (!activeResume) return;
    
    const confirmRollback = window.confirm(`确定要将简历回退到该优化记录（${record.timestamp}）之前吗？这会覆盖这之后的优化内容。`);
    if (!confirmRollback) return;

    const currentHistory = activeResume.aiTailorHistory || [];
    const currentJds = activeResume.aiTailorJds || [];

    const restoredResume = JSON.parse(JSON.stringify(record.originalResumeState));
    
    const updatedHistory = currentHistory.map((r) => {
      if (r.id === record.id) {
        return { ...r, appliedItems: {} };
      }
      return r;
    });
    
    restoredResume.aiTailorHistory = updatedHistory;
    restoredResume.aiTailorJds = currentJds;

    updateResume(activeResume.id, restoredResume);
    
    if (activeRecordId === record.id) {
      setTailorResult(null);
      setAppliedItems({});
      setActiveRecordId(null);
      originalResumeRef.current = null;
    }

    toast.success("已成功将简历数据回退！");
  };

  const handleDeleteRecord = (recordId: string) => {
    if (!activeResume) return;
    const currentHistory = activeResume.aiTailorHistory || [];
    const updatedHistory = currentHistory.filter((r) => r.id !== recordId);
    
    updateResume(activeResume.id, { aiTailorHistory: updatedHistory });
    
    if (activeRecordId === recordId) {
      restoreOriginal();
    }
    toast.success("已删除该优化记录");
  };

  const handleSaveJd = () => {
    if (!jobDescription.trim()) {
      toast.error("请输入 JD 内容");
      return;
    }
    if (!activeResume) return;
    const currentJds = activeResume.aiTailorJds || [];
    if (currentJds.some((j) => j.content === jobDescription.trim())) {
      toast.info("该 JD 已存在于常用列表中");
      return;
    }
    const snippet = jobDescription.trim().slice(0, 15) + (jobDescription.trim().length > 15 ? "..." : "");
    const title = snippet.split("\n")[0] || "未命名 JD";
    const newJd = {
      id: generateUUID(),
      title,
      content: jobDescription.trim(),
      createdAt: new Date().toLocaleString(),
    };
    updateResume(activeResume.id, { aiTailorJds: [newJd, ...currentJds] });
    toast.success("已保存到常用 JD 列表");
  };

  const handleLoadJd = (content: string) => {
    handleJdChange(content);
    setActiveTab("optimize");
    toast.success("已加载 JD 岗位要求");
  };

  const handleDeleteJd = (jdId: string) => {
    if (!activeResume) return;
    const currentJds = activeResume.aiTailorJds || [];
    const updatedJds = currentJds.filter((j) => j.id !== jdId);
    updateResume(activeResume.id, { aiTailorJds: updatedJds });
    toast.success("已删除该常用 JD");
  };

  const handleAddJdDirectly = () => {
    if (!newJdTitle.trim() || !newJdContent.trim()) {
      toast.error("请填写标题和内容");
      return;
    }
    if (!activeResume) return;
    const currentJds = activeResume.aiTailorJds || [];
    const newJd = {
      id: generateUUID(),
      title: newJdTitle.trim(),
      content: newJdContent.trim(),
      createdAt: new Date().toLocaleString(),
    };
    updateResume(activeResume.id, { aiTailorJds: [newJd, ...currentJds] });
    setNewJdTitle("");
    setNewJdContent("");
    setIsAddingJd(false);
    toast.success("已添加新常用 JD");
  };

  const renderDiffSection = (itemKey: string, title: string, original: string, optimized: string) => {
    if (!original && !optimized) return null;
    const isApplied = appliedItems[itemKey];
    return (
      <div className="space-y-3 p-4 rounded-xl border border-border bg-card shadow-sm">
        <div className="flex items-center justify-between">
          <h4 className="font-semibold text-sm text-primary flex items-center gap-1.5">
            <span className="w-1.5 h-1.5 rounded-full bg-primary" />
            {title}
          </h4>
          <Button
            size="sm"
            variant={isApplied ? "secondary" : "outline"}
            onClick={() => isApplied ? handleCancelSingle(itemKey) : handleApplySingle(itemKey)}
            className={cn(
              "h-7 px-2.5 rounded-lg text-xs font-semibold transition-all",
              isApplied
                ? "text-emerald-600 dark:text-emerald-400 bg-emerald-500/10 hover:bg-red-500/10 hover:text-red-600 hover:border-red-200"
                : "border-primary/20 text-primary hover:bg-primary/5 hover:border-primary/30"
            )}
          >
            {isApplied ? (
              <span className="flex items-center gap-1">
                <Check className="w-3.5 h-3.5" />
                已应用 (撤销)
              </span>
            ) : (
              "应用该项"
            )}
          </Button>
        </div>
        <div className="grid grid-cols-2 gap-4">
          <div className="space-y-1">
            <div className="text-[10px] text-muted-foreground uppercase font-medium tracking-wider pl-1">
              {t("original")}
            </div>
            <div className="p-3 rounded-lg bg-red-50/30 dark:bg-red-950/10 text-xs border border-red-100/50 dark:border-red-900/20 text-muted-foreground line-through whitespace-pre-wrap overflow-auto max-h-48">
              {original || "（无）"}
            </div>
          </div>
          <div className="space-y-1">
            <div className="text-[10px] text-emerald-600 uppercase font-medium tracking-wider pl-1">
              {t("optimized")}
            </div>
            <div className="p-3 rounded-lg bg-emerald-50/30 dark:bg-emerald-950/10 text-xs border border-emerald-100/50 dark:border-emerald-900/20 text-foreground font-medium whitespace-pre-wrap overflow-auto max-h-48">
              {optimized || "（无）"}
            </div>
          </div>
        </div>
      </div>
    );
  };

  return (
    <Sheet open={isOpen} onOpenChange={handleOpenChange} modal={false}>
      <SheetContent
        side="left"
        className="w-1/2 sm:max-w-1/2 p-0 flex flex-col gap-0 border-r shadow-2xl bg-muted/30 backdrop-blur-xl z-[45]"
      >
        <div className="p-6 pb-4 bg-background/80 backdrop-blur-sm sticky top-0 z-10 border-b flex justify-between items-center">
          <div className="flex items-center gap-2.5">
            <div className="p-2 bg-gradient-to-r from-purple-500 to-pink-500 rounded-xl text-white shadow-md shadow-purple-500/20">
              <Sparkles className="w-5 h-5 animate-pulse" />
            </div>
            <div>
              <SheetTitle className="text-lg font-bold bg-gradient-to-r from-purple-600 to-pink-600 bg-clip-text text-transparent">
                {t("title")}
              </SheetTitle>
              <SheetDescription className="text-xs mt-0.5">
                {isOptimizing
                  ? t("description.optimizing")
                  : tailorResult
                    ? t("description.finished")
                    : t("description.ready")}
              </SheetDescription>
            </div>
          </div>
          <Button
            variant="ghost"
            size="icon"
            className="h-8 w-8 rounded-full text-muted-foreground hover:text-foreground"
            onClick={() => {
              if (!isOptimizing) {
                setIsOpen(false);
              }
            }}
          >
            <X className="w-4 h-4" />
          </Button>
        </div>

        <ScrollArea className="flex-1 px-6 py-6 h-full">
          <div className="space-y-6 pb-24">
            {!tailorResult && !isOptimizing && (
              <>
                {/* 选项卡头部 */}
                <div className="flex border-b border-border mb-4">
                  <button
                    onClick={() => setActiveTab("optimize")}
                    className={cn(
                      "flex-1 pb-2 text-xs font-semibold border-b-2 transition-all",
                      activeTab === "optimize"
                        ? "border-primary text-primary"
                        : "border-transparent text-muted-foreground hover:text-foreground"
                    )}
                  >
                    优化简历
                  </button>
                  <button
                    onClick={() => setActiveTab("history")}
                    className={cn(
                      "flex-1 pb-2 text-xs font-semibold border-b-2 transition-all",
                      activeTab === "history"
                        ? "border-primary text-primary"
                        : "border-transparent text-muted-foreground hover:text-foreground"
                    )}
                  >
                    优化历史 ({(activeResume?.aiTailorHistory || []).length})
                  </button>
                  <button
                    onClick={() => setActiveTab("jds")}
                    className={cn(
                      "flex-1 pb-2 text-xs font-semibold border-b-2 transition-all",
                      activeTab === "jds"
                        ? "border-primary text-primary"
                        : "border-transparent text-muted-foreground hover:text-foreground"
                    )}
                  >
                    常用 JD ({(activeResume?.aiTailorJds || []).length})
                  </button>
                </div>

                {activeTab === "optimize" && (
                  <div className="space-y-6">
                    {/* 岗位 JD 输入框 */}
                    <div className="space-y-2">
                      <div className="flex items-center justify-between">
                        <Label htmlFor="jd-input" className="text-sm font-semibold text-foreground/90">
                          {t("jobDescription")}
                        </Label>
                        <Button
                          size="sm"
                          variant="ghost"
                          className="text-xs text-primary h-7 px-2 hover:bg-primary/5"
                          onClick={handleSaveJd}
                        >
                          保存到常用 JD
                        </Button>
                      </div>
                      <Textarea
                        id="jd-input"
                        placeholder={t("jobDescriptionPlaceholder")}
                        value={jobDescription}
                        onChange={(e) => handleJdChange(e.target.value)}
                        rows={8}
                        className="resize-none rounded-xl border bg-background/50 focus:ring-2 focus:ring-primary/20"
                      />
                    </div>

                    {/* 是否允许虚构经历 */}
                    <div className="flex items-start justify-between p-4 rounded-xl border border-border bg-card shadow-sm transition-all hover:shadow-md">
                      <div className="space-y-1 max-w-[80%]">
                        <Label
                          htmlFor="allow-fictional"
                          className="text-sm font-semibold text-foreground/90 flex items-center gap-1.5 cursor-pointer"
                        >
                          {t("allowFictional")}
                          {allowFictionalHistory && (
                            <AlertTriangle className="w-4 h-4 text-amber-500 animate-bounce" />
                          )}
                        </Label>
                        <p className="text-xs text-muted-foreground leading-relaxed">
                          {t("allowFictionalSub")}
                        </p>
                      </div>
                      <Switch
                        id="allow-fictional"
                        checked={allowFictionalHistory}
                        onCheckedChange={setAllowFictionalHistory}
                        className="mt-0.5"
                      />
                    </div>

                    {/* 引导文案 */}
                    <div className="p-4 rounded-xl bg-primary/5 border border-primary/10 flex items-start gap-2.5">
                      <Info className="w-4.5 h-4.5 text-primary shrink-0 mt-0.5" />
                      <p className="text-xs text-muted-foreground leading-relaxed">
                        AI 将深度解析您的目标岗位，并智能匹配简历中的**专业技能、自我评价、工作与项目经历**。建议保留在合理技术范畴内进行优化。
                      </p>
                    </div>

                    {/* 开始按钮 */}
                    <Button
                      onClick={handleOptimize}
                      className="w-full bg-gradient-to-r from-purple-600 to-pink-600 hover:opacity-95 text-white font-semibold rounded-xl h-12 shadow-lg shadow-purple-500/20"
                    >
                      <Sparkles className="w-4 h-4 mr-2" />
                      {t("button.start")}
                    </Button>
                  </div>
                )}

                {activeTab === "history" && (
                  <div className="space-y-4">
                    {(activeResume?.aiTailorHistory || []).length === 0 ? (
                      <div className="text-center py-8 text-xs text-muted-foreground">
                        暂无优化历史记录
                      </div>
                    ) : (
                      <div className="space-y-3">
                        {(activeResume?.aiTailorHistory || []).map((record) => {
                          const appliedCount = Object.values(record.appliedItems || {}).filter(Boolean).length;
                          const totalCount = record.tailorResult ? (
                            (record.tailorResult.selfEvaluationContent ? 1 : 0) +
                            (record.tailorResult.skillContent ? 1 : 0) +
                            (record.tailorResult.experienceUpdates?.length || 0) +
                            (record.tailorResult.projectUpdates?.length || 0) +
                            (record.tailorResult.newExperience?.length || 0) +
                            (record.tailorResult.newProjects?.length || 0)
                          ) : 0;

                          return (
                            <div key={record.id} className="p-4 rounded-xl border border-border bg-card shadow-sm space-y-3 hover:shadow-md transition-all">
                              <div className="flex justify-between items-start">
                                <div>
                                  <div className="font-semibold text-xs text-foreground/90">{record.timestamp}</div>
                                  <div className="text-[10px] text-muted-foreground mt-0.5 max-w-[280px] truncate">
                                    JD: {record.jdContent}
                                  </div>
                                </div>
                                <span className="text-[10px] bg-purple-100 text-purple-700 dark:bg-purple-950/30 dark:text-purple-400 px-2 py-0.5 rounded-full font-medium">
                                  已采纳 {appliedCount}/{totalCount}
                                </span>
                              </div>
                              <div className="flex gap-2">
                                <Button
                                  size="sm"
                                  variant="outline"
                                  className="flex-1 text-[10px] h-7 border-primary/20 text-primary hover:bg-primary/5"
                                  onClick={() => handleLoadRecord(record)}
                                >
                                  加载对比与预览
                                </Button>
                                <Button
                                  size="sm"
                                  variant="outline"
                                  className="text-[10px] h-7 text-amber-600 hover:text-amber-700 hover:bg-amber-50 dark:hover:bg-amber-950/30"
                                  onClick={() => handleRollbackRecord(record)}
                                >
                                  回退简历
                                </Button>
                                <Button
                                  size="sm"
                                  variant="ghost"
                                  className="text-[10px] h-7 text-red-500 hover:bg-red-50 dark:hover:bg-red-950/30"
                                  onClick={() => handleDeleteRecord(record.id)}
                                >
                                  删除
                                </Button>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                )}

                {activeTab === "jds" && (
                  <div className="space-y-4">
                    <div className="flex justify-between items-center mb-2">
                      <span className="text-xs font-semibold text-foreground/90">常用 JD 岗位要求列表</span>
                      <Button
                        size="sm"
                        variant="outline"
                        className="text-[10px] h-7 px-2"
                        onClick={() => setIsAddingJd(!isAddingJd)}
                      >
                        {isAddingJd ? "取消添加" : "添加常用 JD"}
                      </Button>
                    </div>

                    {isAddingJd ? (
                      <div className="p-4 rounded-xl border border-border bg-card shadow-sm space-y-3">
                        <div className="space-y-1">
                          <Label htmlFor="jd-title-input" className="text-[11px] font-semibold text-foreground/80">
                            岗位/备注标题
                          </Label>
                          <input
                            id="jd-title-input"
                            type="text"
                            placeholder="如：字节跳动 前端开发工程师"
                            value={newJdTitle}
                            onChange={(e) => setNewJdTitle(e.target.value)}
                            className="w-full text-xs p-2 rounded-lg border bg-background/50 focus:ring-2 focus:ring-primary/20"
                          />
                        </div>
                        <div className="space-y-1">
                          <Label htmlFor="jd-content-input" className="text-[11px] font-semibold text-foreground/80">
                            岗位 JD 要求
                          </Label>
                          <Textarea
                            id="jd-content-input"
                            placeholder="请粘贴岗位招聘要求..."
                            value={newJdContent}
                            onChange={(e) => setNewJdContent(e.target.value)}
                            rows={5}
                            className="w-full text-xs resize-none rounded-lg border bg-background/50 focus:ring-2 focus:ring-primary/20"
                          />
                        </div>
                        <Button
                          size="sm"
                          className="w-full h-8 text-xs font-semibold"
                          onClick={handleAddJdDirectly}
                        >
                          保存常用 JD
                        </Button>
                      </div>
                    ) : (
                      <>
                        {(activeResume?.aiTailorJds || []).length === 0 ? (
                          <div className="text-center py-8 text-xs text-muted-foreground">
                            暂无常用 JD，可在左侧输入时点击「保存到常用 JD」
                          </div>
                        ) : (
                          <div className="space-y-3">
                            {(activeResume?.aiTailorJds || []).map((jd) => (
                              <div key={jd.id} className="p-3 rounded-xl border border-border bg-card shadow-sm space-y-2">
                                <div className="flex justify-between items-start">
                                  <div className="font-semibold text-xs text-foreground/90">{jd.title}</div>
                                  <div className="text-[10px] text-muted-foreground">{jd.createdAt}</div>
                                </div>
                                <p className="text-[10px] text-muted-foreground line-clamp-3 whitespace-pre-wrap bg-muted/40 p-2 rounded-lg">
                                  {jd.content}
                                </p>
                                <div className="flex gap-2 justify-end">
                                  <Button
                                    size="sm"
                                    variant="outline"
                                    className="text-[10px] h-6 px-2.5"
                                    onClick={() => handleLoadJd(jd.content)}
                                  >
                                    加载到输入框
                                  </Button>
                                  <Button
                                    size="sm"
                                    variant="ghost"
                                    className="text-[10px] h-6 px-2 text-red-500 hover:bg-red-50 dark:hover:bg-red-950/30"
                                    onClick={() => handleDeleteJd(jd.id)}
                                  >
                                    删除
                                  </Button>
                                </div>
                              </div>
                            ))}
                          </div>
                        )}
                      </>
                    )}
                  </div>
                )}
              </>
            )}

            {isOptimizing && (
              <div className="flex flex-col items-center justify-center py-20 text-center space-y-4">
                <div className="relative">
                  <div className="w-16 h-16 rounded-full border-4 border-primary/10 border-t-primary animate-spin" />
                  <Sparkles className="w-6 h-6 text-primary absolute top-1/2 left-1/2 transform -translate-x-1/2 -translate-y-1/2 animate-pulse" />
                </div>
                <div>
                  <h3 className="font-semibold text-base">{t("button.generating")}</h3>
                  <p className="text-xs text-muted-foreground max-w-[280px] mt-1 leading-normal">
                    正在深度润色和重组简历数据，使其更加契合您的招聘岗位...
                  </p>
                </div>
              </div>
            )}

            {tailorResult && !isOptimizing && (
              <div className="space-y-6">
                {activeRecordId && (
                  <div className="p-3 rounded-xl bg-purple-50/50 dark:bg-purple-950/10 border border-purple-100 dark:border-purple-900/20 flex items-center justify-between text-xs animate-in fade-in duration-300">
                    <span className="text-purple-700 dark:text-purple-400 font-medium">
                      正在查看优化记录: {
                        (activeResume?.aiTailorHistory || []).find(r => r.id === activeRecordId)?.timestamp || "最新优化"
                      }
                    </span>
                    <Button
                      size="sm"
                      variant="ghost"
                      className="h-6 px-2 text-[10px] text-purple-700 hover:bg-purple-100/50 dark:text-purple-400 dark:hover:bg-purple-900/30"
                      onClick={() => {
                        restoreOriginal();
                        setActiveTab("history");
                      }}
                    >
                      返回历史
                    </Button>
                  </div>
                )}

                {/* 预览开关和一键操作 */}
                <div className="p-4 rounded-xl border border-purple-100 bg-purple-50/10 dark:border-purple-900/30 dark:bg-purple-950/5 space-y-3">
                  <div className="flex items-center justify-between">
                    <div className="space-y-0.5">
                      <Label htmlFor="preview-mode" className="text-sm font-semibold text-foreground/90 flex items-center gap-1.5 cursor-pointer">
                        <Sparkles className="w-4 h-4 text-purple-500 animate-pulse" />
                        实时预览高亮效果
                      </Label>
                      <p className="text-xs text-muted-foreground">
                        在右侧简历中以紫色背景、虚线下划线高亮显示未采纳的 AI 优化内容
                      </p>
                    </div>
                    <Switch
                      id="preview-mode"
                      checked={isPreviewMode}
                      onCheckedChange={handleTogglePreview}
                    />
                  </div>
                  
                  <div className="flex gap-2 pt-2 border-t border-purple-100/50 dark:border-purple-900/20">
                    <Button
                      size="sm"
                      variant="outline"
                      className="flex-1 text-xs h-8 border-purple-200 text-purple-700 hover:bg-purple-50 dark:border-purple-900/50 dark:text-purple-400 dark:hover:bg-purple-950/30"
                      onClick={handleApplyAll}
                    >
                      一键应用全部
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      className="flex-1 text-xs h-8 border-border text-muted-foreground hover:bg-accent"
                      onClick={handleResetAll}
                    >
                      一键撤回全部
                    </Button>
                  </div>
                </div>

                {/* 对比列表 */}
                <div className="space-y-4">
                  {/* 自我评价对比 */}
                  {renderDiffSection(
                    "selfEvaluation",
                    t("sections.selfEvaluation"),
                    originalResumeRef.current?.selfEvaluationContent || "",
                    tailorResult.selfEvaluationContent
                  )}

                  {/* 专业技能对比 */}
                  {renderDiffSection(
                    "skill",
                    t("sections.skill"),
                    originalResumeRef.current?.skillContent || "",
                    tailorResult.skillContent
                  )}

                  {/* 工作经历优化对比 */}
                  {tailorResult.experienceUpdates &&
                    tailorResult.experienceUpdates.map((update) => {
                      const originalExp = originalResumeRef.current?.experience?.find((e) => e.id === update.id);
                      if (!originalExp) return null;
                      const itemKey = `exp-update-${update.id}`;
                      const isApplied = appliedItems[itemKey];
                      return (
                        <div
                          key={update.id}
                          className="space-y-3 p-4 rounded-xl border border-border bg-card shadow-sm"
                        >
                          <div className="flex items-center justify-between">
                            <h4 className="font-semibold text-sm text-primary flex items-center gap-1.5">
                              <span className="w-1.5 h-1.5 rounded-full bg-primary" />
                              {originalExp.company} — {t("sections.experience")}
                            </h4>
                            <div className="flex items-center gap-2">
                              {originalExp.position !== update.position && (
                                <span className="text-[10px] bg-primary/10 text-primary px-2 py-0.5 rounded-full hidden sm:inline-block">
                                  职位微调: {originalExp.position} → {update.position}
                                </span>
                              )}
                              <Button
                                size="sm"
                                variant={isApplied ? "secondary" : "outline"}
                                onClick={() => isApplied ? handleCancelSingle(itemKey) : handleApplySingle(itemKey)}
                                className={cn(
                                  "h-7 px-2.5 rounded-lg text-xs font-semibold transition-all",
                                  isApplied
                                    ? "text-emerald-600 dark:text-emerald-400 bg-emerald-500/10 hover:bg-red-500/10 hover:text-red-600 hover:border-red-200"
                                    : "border-primary/20 text-primary hover:bg-primary/5 hover:border-primary/30"
                                )}
                              >
                                {isApplied ? (
                                  <span className="flex items-center gap-1">
                                    <Check className="w-3.5 h-3.5" />
                                    已应用 (撤销)
                                  </span>
                                ) : (
                                  "应用该项"
                                )}
                              </Button>
                            </div>
                          </div>
                          <div className="grid grid-cols-2 gap-4">
                            <div className="space-y-1">
                              <div className="text-[10px] text-muted-foreground uppercase font-medium tracking-wider pl-1">
                                {t("original")}
                              </div>
                              <div
                                className="p-3 rounded-lg bg-red-50/30 dark:bg-red-950/10 text-xs border border-red-100/50 dark:border-red-900/20 text-muted-foreground line-through overflow-auto max-h-48"
                                dangerouslySetInnerHTML={{ __html: originalExp.details || "" }}
                              />
                            </div>
                            <div className="space-y-1">
                              <div className="text-[10px] text-emerald-600 uppercase font-medium tracking-wider pl-1">
                                {t("optimized")}
                              </div>
                              <div
                                className="p-3 rounded-lg bg-emerald-50/30 dark:bg-emerald-950/10 text-xs border border-emerald-100/50 dark:border-emerald-900/20 text-foreground font-medium overflow-auto max-h-48"
                                dangerouslySetInnerHTML={{ __html: update.details || "" }}
                              />
                            </div>
                          </div>
                        </div>
                      );
                    })}

                  {/* 项目经历优化对比 */}
                  {tailorResult.projectUpdates &&
                    tailorResult.projectUpdates.map((update) => {
                      const originalProj = originalResumeRef.current?.projects?.find((p) => p.id === update.id);
                      if (!originalProj) return null;
                      const itemKey = `proj-update-${update.id}`;
                      const isApplied = appliedItems[itemKey];
                      return (
                        <div
                          key={update.id}
                          className="space-y-3 p-4 rounded-xl border border-border bg-card shadow-sm"
                        >
                          <div className="flex items-center justify-between">
                            <h4 className="font-semibold text-sm text-primary flex items-center gap-1.5">
                              <span className="w-1.5 h-1.5 rounded-full bg-primary" />
                              {originalProj.name} — {t("sections.project")}
                            </h4>
                            <div className="flex items-center gap-2">
                              {originalProj.role !== update.role && (
                                <span className="text-[10px] bg-primary/10 text-primary px-2 py-0.5 rounded-full hidden sm:inline-block">
                                  角色调整: {originalProj.role} → {update.role}
                                </span>
                              )}
                              <Button
                                size="sm"
                                variant={isApplied ? "secondary" : "outline"}
                                onClick={() => isApplied ? handleCancelSingle(itemKey) : handleApplySingle(itemKey)}
                                className={cn(
                                  "h-7 px-2.5 rounded-lg text-xs font-semibold transition-all",
                                  isApplied
                                    ? "text-emerald-600 dark:text-emerald-400 bg-emerald-500/10 hover:bg-red-500/10 hover:text-red-600 hover:border-red-200"
                                    : "border-primary/20 text-primary hover:bg-primary/5 hover:border-primary/30"
                                )}
                              >
                                {isApplied ? (
                                  <span className="flex items-center gap-1">
                                    <Check className="w-3.5 h-3.5" />
                                    已应用 (撤销)
                                  </span>
                                ) : (
                                  "应用该项"
                                )}
                              </Button>
                            </div>
                          </div>
                          <div className="grid grid-cols-2 gap-4">
                            <div className="space-y-1">
                              <div className="text-[10px] text-muted-foreground uppercase font-medium tracking-wider pl-1">
                                {t("original")}
                              </div>
                              <div
                                className="p-3 rounded-lg bg-red-50/30 dark:bg-red-950/10 text-xs border border-red-100/50 dark:border-red-900/20 text-muted-foreground line-through overflow-auto max-h-48"
                                dangerouslySetInnerHTML={{ __html: originalProj.description || "" }}
                              />
                            </div>
                            <div className="space-y-1">
                              <div className="text-[10px] text-emerald-600 uppercase font-medium tracking-wider pl-1">
                                {t("optimized")}
                              </div>
                              <div
                                className="p-3 rounded-lg bg-emerald-50/30 dark:bg-emerald-950/10 text-xs border border-emerald-100/50 dark:border-emerald-900/20 text-foreground font-medium overflow-auto max-h-48"
                                dangerouslySetInnerHTML={{ __html: update.description || "" }}
                              />
                            </div>
                          </div>
                        </div>
                      );
                    })}

                  {/* 新增工作经历 (如果允许虚构且存在) */}
                  {allowFictionalHistory &&
                    tailorResult.newExperience &&
                    tailorResult.newExperience.length > 0 && (
                      <div className="space-y-3 p-4 rounded-xl border border-amber-200 bg-amber-50/10 dark:border-amber-900/30 dark:bg-amber-950/5 shadow-sm">
                        <h4 className="font-semibold text-sm text-amber-600 dark:text-amber-400 flex items-center gap-1.5">
                          <AlertTriangle className="w-4 h-4 text-amber-500" />
                          {t("sections.newExperience")} (AI 虚构)
                        </h4>
                        <div className="space-y-3">
                          {tailorResult.newExperience.map((exp, index) => {
                            const itemKey = `exp-new-${index}`;
                            const isApplied = appliedItems[itemKey];
                            return (
                              <div key={index} className="p-3 rounded-lg bg-background border border-amber-100 dark:border-amber-900/30 text-xs space-y-2">
                                <div className="flex justify-between items-center">
                                  <div className="font-semibold text-foreground">
                                    {exp.company} — {exp.position}
                                  </div>
                                  <div className="flex items-center gap-2">
                                    <span className="text-muted-foreground">{exp.date}</span>
                                    <Button
                                      size="sm"
                                      variant={isApplied ? "secondary" : "outline"}
                                      onClick={() => isApplied ? handleCancelSingle(itemKey) : handleApplySingle(itemKey)}
                                      className={cn(
                                        "h-6 px-2 rounded-lg text-[10px] font-semibold transition-all",
                                        isApplied
                                          ? "text-emerald-600 dark:text-emerald-400 bg-emerald-500/10 hover:bg-red-500/10 hover:text-red-600 hover:border-red-200"
                                          : "border-primary/20 text-primary hover:bg-primary/5 hover:border-primary/30"
                                      )}
                                    >
                                      {isApplied ? "已添加 (撤销)" : "添加该项"}
                                    </Button>
                                  </div>
                                </div>
                                <div dangerouslySetInnerHTML={{ __html: exp.details || "" }} className="text-muted-foreground leading-normal" />
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    )}

                  {/* 新增项目经历 (如果允许虚构且存在) */}
                  {allowFictionalHistory &&
                    tailorResult.newProjects &&
                    tailorResult.newProjects.length > 0 && (
                      <div className="space-y-3 p-4 rounded-xl border border-amber-200 bg-amber-50/10 dark:border-amber-900/30 dark:bg-amber-950/5 shadow-sm">
                        <h4 className="font-semibold text-sm text-amber-600 dark:text-amber-400 flex items-center gap-1.5">
                          <AlertTriangle className="w-4 h-4 text-amber-500" />
                          {t("sections.newProject")} (AI 虚构)
                        </h4>
                        <div className="space-y-3">
                          {tailorResult.newProjects.map((proj, index) => {
                            const itemKey = `proj-new-${index}`;
                            const isApplied = appliedItems[itemKey];
                            return (
                              <div key={index} className="p-3 rounded-lg bg-background border border-amber-100 dark:border-amber-900/30 text-xs space-y-2">
                                <div className="flex justify-between items-center">
                                  <div className="font-semibold text-foreground">
                                    {proj.name} — {proj.role}
                                  </div>
                                  <div className="flex items-center gap-2">
                                    <span className="text-muted-foreground">{proj.date}</span>
                                    <Button
                                      size="sm"
                                      variant={isApplied ? "secondary" : "outline"}
                                      onClick={() => isApplied ? handleCancelSingle(itemKey) : handleApplySingle(itemKey)}
                                      className={cn(
                                        "h-6 px-2 rounded-lg text-[10px] font-semibold transition-all",
                                        isApplied
                                          ? "text-emerald-600 dark:text-emerald-400 bg-emerald-500/10 hover:bg-red-500/10 hover:text-red-600 hover:border-red-200"
                                          : "border-primary/20 text-primary hover:bg-primary/5 hover:border-primary/30"
                                      )}
                                    >
                                      {isApplied ? "已添加 (撤销)" : "添加该项"}
                                    </Button>
                                  </div>
                                </div>
                                <div dangerouslySetInnerHTML={{ __html: proj.description || "" }} className="text-muted-foreground leading-normal" />
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    )}
                </div>

                {/* 底部操作区 */}
                <div className="flex gap-4">
                  <Button
                    variant="outline"
                    className="flex-1 rounded-xl h-11 border-border text-red-600 hover:text-red-700 hover:bg-red-50 dark:hover:bg-red-950/30"
                    onClick={handleDiscardAll}
                  >
                    放弃本次修改
                  </Button>
                  <Button
                    onClick={handleSaveAll}
                    className="flex-1 bg-gradient-to-r from-purple-600 to-pink-600 hover:opacity-95 text-white font-semibold rounded-xl h-11 shadow-md shadow-purple-500/10"
                  >
                    <Check className="w-4 h-4 mr-2" />
                    确认保存修改
                  </Button>
                </div>
              </div>
            )}
          </div>
        </ScrollArea>
      </SheetContent>
    </Sheet>
  );
}
