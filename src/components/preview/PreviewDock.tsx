import React, { useCallback, useState } from "react";
import {
  Edit2,
  PanelRightClose,
  PanelRightOpen,
  SpellCheck2,
  Home,
  Copy,
  Download,
  Printer,
  FileJson,
  Loader2,
  Eye,
  FileText,
  Briefcase,
  Languages
} from "lucide-react";
import { RiMarkdownLine } from "@remixicon/react";
import { toast } from "sonner";
import { motion } from "framer-motion";
import { useTranslations } from "@/i18n/compat/client";
import { useRouter } from "@/lib/navigation";
import { Dock, DockIcon } from "@/components/magicui/dock";
import { Button } from "@/components/ui/button";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger
} from "@/components/ui/tooltip";
import TemplateSheet from "@/components/shared/TemplateSheet";
import { GITHUB_REPO_URL, PDF_EXPORT_CONFIG } from "@/config";
import { cn } from "@/lib/utils";
import { useGrammarCheck } from "@/hooks/useGrammarCheck";
import { useAIConfigStore } from "@/store/useAIConfigStore";
import { AI_MODEL_CONFIGS } from "@/config/ai";
import { useResumeStore } from "@/store/useResumeStore";
import { useAIConfiguration } from "@/hooks/useAIConfiguration";
import { FAQDialog } from "./FAQDialog";
import PdfExport from "@/components/shared/PdfExport";

export type IconProps = React.HTMLAttributes<SVGElement>;

interface PreviewDockProps {
  sidePanelCollapsed: boolean;
  editPanelCollapsed: boolean;
  previewPanelCollapsed: boolean;
  toggleSidePanel: () => void;
  toggleEditPanel: () => void;
  togglePreviewPanel: () => void;
  resumeContentRef: React.RefObject<HTMLDivElement>;
}

const Icons = {
  gitHub: (props: IconProps) => (
    <svg viewBox="0 0 438.549 438.549" {...props}>
      <path
        fill="currentColor"
        d="M409.132 114.573c-19.608-33.596-46.205-60.194-79.798-79.8-33.598-19.607-70.277-29.408-110.063-29.408-39.781 0-76.472 9.804-110.063 29.408-33.596 19.605-60.192 46.204-79.8 79.8C9.803 148.168 0 184.854 0 224.63c0 47.78 13.94 90.745 41.827 128.906 27.884 38.164 63.906 64.572 108.063 79.227 5.14.954 8.945.283 11.419-1.996 2.475-2.282 3.711-5.14 3.711-8.562 0-.571-.049-5.708-.144-15.417a2549.81 2549.81 0 01-.144-25.406l-6.567 1.136c-4.187.767-9.469 1.092-15.846 1-6.374-.089-12.991-.757-19.842-1.999-6.854-1.231-13.229-4.086-19.13-8.559-5.898-4.473-10.085-10.328-12.56-17.556l-2.855-6.57c-1.903-4.374-4.899-9.233-8.992-14.559-4.093-5.331-8.232-8.945-12.419-10.848l-1.999-1.431c-1.332-.951-2.568-2.098-3.711-3.429-1.142-1.331-1.997-2.663-2.568-3.997-.572-1.335-.098-2.43 1.427-3.289 1.525-.859 4.281-1.276 8.28-1.276l5.708.853c3.807.763 8.516 3.042 14.133 6.851 5.614 3.806 10.229 8.754 13.846 14.842 4.38 7.806 9.657 13.754 15.846 17.847 6.184 4.093 12.419 6.136 18.699 6.136 6.28 0 11.704-.476 16.274-1.423 4.565-.952 8.848-2.383 12.847-4.285 1.713-12.758 6.377-22.559 13.988-29.41-10.848-1.14-20.601-2.857-29.264-5.14-8.658-2.286-17.605-5.996-26.835-11.14-9.235-5.137-16.896-11.516-22.985-19.126-6.09-7.614-11.088-17.61-14.987-29.979-3.901-12.374-5.852-26.648-5.852-42.826 0-23.035 7.52-42.637 22.557-58.817-7.044-17.318-6.379-36.732 1.997-58.24 5.52-1.715 13.706-.428 24.554 3.853 10.85 4.283 18.794 7.952 23.84 10.994 5.046 3.041 9.089 5.618 12.135 7.708 17.705-4.947 35.976-7.421 54.818-7.421s37.117 2.474 54.823 7.421l10.849-6.849c7.419-4.57 16.18-8.758 26.262-12.565 10.088-3.805 17.802-4.853 23.134-3.138 8.562 21.509 9.325 40.922 2.279 58.24 15.036 16.18 22.559 35.787 22.559 58.817 0 16.178-1.958 30.497-5.853 42.966-3.9 12.471-8.941 22.457-15.125 29.979-6.191 7.521-13.901 13.85-23.131 18.986-9.232 5.14-18.182 8.85-26.84 11.136-8.662 2.286-18.415 4.004-29.263 5.146 9.894 8.562 14.842 22.077 14.842 40.539v60.237c0 3.422 1.19 6.279 3.572 8.562 2.379 2.279 6.136 2.95 11.276 1.995 44.163-14.653 80.185-41.062 108.068-79.226 27.88-38.161 41.825-81.126 41.825-128.906-.01-39.771-9.818-76.454-29.414-110.049z"
      ></path>
    </svg>
  )
};

const MagicThread = ({ height = 40 }: { height?: number }) => (
  <div className="relative flex flex-col items-center" style={{ height }}>
    {/* Base dashed line */}
    <div className="absolute inset-y-0 w-[1px] border-l border-dashed border-primary/30" />
    
    {/* Traveling pulse */}
    <motion.div
      className="absolute top-0 w-[1px] h-4 bg-gradient-to-b from-transparent via-primary to-transparent"
      animate={{
        top: ["0%", "100%"],
        opacity: [0, 1, 0],
      }}
      transition={{
        duration: 2.5,
        repeat: Infinity,
        ease: "easeInOut",
      }}
    />
  </div>
);

const PreviewDock = ({
  sidePanelCollapsed,
  editPanelCollapsed,
  previewPanelCollapsed,
  toggleSidePanel,
  toggleEditPanel,
  togglePreviewPanel,
  resumeContentRef
}: PreviewDockProps) => {
  const router = useRouter();
  const t = useTranslations("previewDock");
  const { checkGrammar, isChecking } = useGrammarCheck();

  const [isTranslating, setIsTranslating] = useState(false);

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
    geminiModelId
  } = useAIConfigStore();

  const { duplicateResume, setActiveResume, activeResumeId, activeResume, updateGlobalSettings, updateResume } = useResumeStore();
  const { globalSettings = {} } = activeResume || {};

  const { checkConfiguration } = useAIConfiguration();

  // ... (keep other hooks)

  const handleGrammarCheck = useCallback(async () => {
    if (!checkConfiguration()) {
      return;
    }

    try {
      const previewContent =
        resumeContentRef.current || document.getElementById("resume-preview");
      if (!previewContent) {
        toast.error(t("grammarCheck.errorToast"));
        return;
      }

      const text = previewContent.innerText?.trim();
      if (!text) {
        toast.error(t("grammarCheck.errorToast"));
        return;
      }

      await checkGrammar(text);
    } catch (error) {
      toast.error(t("grammarCheck.errorToast"));
    }
  }, [resumeContentRef, checkConfiguration, checkGrammar, t]);

  const handleAITailor = useCallback(() => {
    document.dispatchEvent(new CustomEvent("open-tailor-drawer"));
  }, []);

  const handleGoGitHub = () => {
    window.open(GITHUB_REPO_URL, "_blank");
  };

  const handleCopyResume = useCallback(() => {
    if (!activeResumeId) return;
    try {
      const newId = duplicateResume(activeResumeId);
      const targetPath = `/app/workbench/${newId}`;
      setActiveResume(newId);
      toast.success(t("copyResume.success"));
      router.push({ to: "/app/workbench/$id", params: { id: newId } });

      requestAnimationFrame(() => {
        if (window.location.pathname !== targetPath) {
          window.location.assign(targetPath);
        }
      });
    } catch (error) {
      toast.error(t("copyResume.error"));
    }
  }, [activeResumeId, duplicateResume, router, setActiveResume, t]);

  const handleTranslateToEnglish = useCallback(async () => {
    if (!activeResume || !activeResumeId) return;

    if (!checkConfiguration()) {
      return;
    }

    let toastId: string | number | undefined;
    try {
      setIsTranslating(true);
      toastId = toast.loading(t("translateToEnglish.translating"));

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

      const defaultModel = selectedModel === "deepseek" ? "deepseek-chat" : modelId;

      const response = await fetch("/api/translate", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          apiKey,
          apiEndpoint: selectedModel === "openai" ? openaiApiEndpoint : undefined,
          model: defaultModel,
          modelType: selectedModel,
          resumeData: activeResume,
        }),
      });

      if (!response.ok) {
        throw new Error("Translation request failed");
      }

      const result = await response.json();
      const content = result.choices?.[0]?.message?.content || "";

      // Clean up markdown wrapping if present
      let cleanedContent = content.trim();
      if (cleanedContent.startsWith("```json")) {
        cleanedContent = cleanedContent.replace(/^```json/, "").replace(/```$/, "");
      } else if (cleanedContent.startsWith("```")) {
        cleanedContent = cleanedContent.replace(/^```/, "").replace(/```$/, "");
      }

      const translatedData = JSON.parse(cleanedContent);

      // Now create a copy of the resume
      const newId = duplicateResume(activeResumeId);
      const targetPath = `/app/workbench/${newId}`;

      // Retrieve the duplicated resume from the store to update it properly
      const allResumes = useResumeStore.getState().resumes;
      const copiedResume = allResumes[newId];

      if (!copiedResume) {
        throw new Error("Failed to copy resume");
      }

      // Merge the translated fields
      const updatedResume = {
        ...copiedResume,
        title: `${copiedResume.title} (English)`,
        skillContent: translatedData.skillContent || copiedResume.skillContent,
        selfEvaluationContent: translatedData.selfEvaluationContent || copiedResume.selfEvaluationContent,
        basic: {
          ...copiedResume.basic,
          title: translatedData.basic?.title || copiedResume.basic.title,
          employementStatus: translatedData.basic?.employementStatus || copiedResume.basic.employementStatus,
        },
        education: (copiedResume.education || []).map((edu: any) => {
          const trans = (translatedData.education || []).find((t: any) => t.id === edu.id);
          return trans
            ? {
                ...edu,
                school: trans.school || edu.school,
                major: trans.major || edu.major,
                degree: trans.degree || edu.degree,
                description: trans.description || edu.description,
              }
            : edu;
        }),
        experience: (copiedResume.experience || []).map((exp: any) => {
          const trans = (translatedData.experience || []).find((t: any) => t.id === exp.id);
          return trans
            ? {
                ...exp,
                company: trans.company || exp.company,
                position: trans.position || exp.position,
                details: trans.details || exp.details,
              }
            : exp;
        }),
        projects: (copiedResume.projects || []).map((proj: any) => {
          const trans = (translatedData.projects || []).find((t: any) => t.id === proj.id);
          return trans
            ? {
                ...proj,
                name: trans.name || proj.name,
                role: trans.role || proj.role,
                description: trans.description || proj.description,
              }
            : proj;
        }),
        customData: Object.keys(copiedResume.customData || {}).reduce((acc, key) => {
          const items = copiedResume.customData[key] || [];
          const translatedItems = (translatedData.customData?.[key] || []).map((transItem: any) => {
            const originalItem = items.find((it: any) => it.id === transItem.id);
            return originalItem
              ? {
                  ...originalItem,
                  title: transItem.title || originalItem.title,
                  subtitle: transItem.subtitle || originalItem.subtitle,
                  description: transItem.description || originalItem.description,
                }
              : transItem;
          });
          acc[key] = translatedItems.length > 0 ? translatedItems : items;
          return acc;
        }, {} as any),
      };

      // Save the translated content back to the duplicated resume
      updateResume(newId, updatedResume);

      // Switch active resume and redirect
      setActiveResume(newId);
      if (toastId) toast.dismiss(toastId);
      toast.success(t("translateToEnglish.success"));
      router.push({ to: "/app/workbench/$id", params: { id: newId } });

      requestAnimationFrame(() => {
        if (window.location.pathname !== targetPath) {
          window.location.assign(targetPath);
        }
      });
    } catch (error) {
      console.error("Translation error:", error);
      if (toastId) toast.dismiss(toastId);
      toast.error(t("translateToEnglish.error"));
    } finally {
      setIsTranslating(false);
    }
  }, [
    activeResume,
    activeResumeId,
    checkConfiguration,
    selectedModel,
    doubaoApiKey,
    doubaoModelId,
    openaiApiKey,
    openaiModelId,
    openaiApiEndpoint,
    geminiApiKey,
    geminiModelId,
    deepseekApiKey,
    deepseekModelId,
    duplicateResume,
    updateResume,
    setActiveResume,
    router,
    t,
  ]);

  return (
    <>
      <div className="hidden md:flex flex-col items-center fixed top-1/2 right-3 transform -translate-y-1/2 z-[50]">
        <TooltipProvider delayDuration={0}>
          <Dock className="bg-background/80 border border-border/40 shadow-xl mb-0">
            <div className="flex flex-col gap-2">
              <Tooltip>
                <TooltipTrigger asChild>
                  <div className="w-8 h-8 flex items-center justify-center">
                    <DockIcon>
                      <div className="flex h-7 w-7 items-center justify-center rounded-lg">
                        <TemplateSheet />
                      </div>
                    </DockIcon>
                  </div>
                </TooltipTrigger>
                <TooltipContent side="left" sideOffset={10}>
                  <p>{t("switchTemplate")}</p>
                </TooltipContent>
              </Tooltip>

              <Tooltip>
                <TooltipTrigger asChild>
                  <div className="w-8 h-8 flex items-center justify-center">
                    <DockIcon
                      onClick={handleGrammarCheck}
                      className={cn(isChecking && "animate-pulse")}
                    >
                      <SpellCheck2
                        className={cn("h-4 w-4", isChecking && "animate-spin")}
                      />
                    </DockIcon>
                  </div>
                </TooltipTrigger>
                <TooltipContent side="left" sideOffset={10}>
                  <p>
                    {isChecking
                      ? t("grammarCheck.checking")
                      : t("grammarCheck.idle")}
                  </p>
                </TooltipContent>
              </Tooltip>

              <Tooltip>
                <TooltipTrigger asChild>
                  <div className="w-8 h-8 flex items-center justify-center">
                    <DockIcon onClick={handleAITailor}>
                      <Briefcase className="h-4 w-4" />
                    </DockIcon>
                  </div>
                </TooltipTrigger>
                <TooltipContent side="left" sideOffset={10}>
                  <p>{t("aiTailor")}</p>
                </TooltipContent>
              </Tooltip>

              <Tooltip>
                <TooltipTrigger asChild>
                  <div className="w-8 h-8 flex items-center justify-center">
                    <DockIcon
                      onClick={() => {
                        updateGlobalSettings({ autoOnePage: !globalSettings?.autoOnePage });
                        toast.success(
                          globalSettings?.autoOnePage
                            ? t("autoOnePage.disabled")
                            : t("autoOnePage.enabled")
                        );
                      }}
                      className={cn(
                        globalSettings?.autoOnePage && [
                          "bg-primary text-primary-foreground",
                          "hover:bg-primary/90 dark:hover:bg-primary/90",
                          "shadow-sm"
                        ]
                      )}
                    >
                      <FileText className="h-4 w-4" />
                    </DockIcon>
                  </div>
                </TooltipTrigger>
                <TooltipContent side="left" sideOffset={10}>
                  <p>{t("autoOnePage.tooltip")}</p>
                </TooltipContent>
              </Tooltip>

              <Tooltip>
                <PdfExport>
                  <TooltipTrigger asChild>
                    <div className="w-8 h-8 flex items-center justify-center">
                      <DockIcon>
                        <Download className="h-4 w-4" />
                      </DockIcon>
                    </div>
                  </TooltipTrigger>
                </PdfExport>
                <TooltipContent side="left" sideOffset={10}>
                  <p>{t("export.tooltip")}</p>
                </TooltipContent>
              </Tooltip>

              <Tooltip>
                <TooltipTrigger asChild>
                  <div className="w-8 h-8 flex items-center justify-center">
                    <DockIcon onClick={handleCopyResume}>
                      <Copy className="h-4 w-4" />
                    </DockIcon>
                  </div>
                </TooltipTrigger>
                <TooltipContent side="left" sideOffset={10}>
                  <p>{t("copyResume.tooltip")}</p>
                </TooltipContent>
              </Tooltip>

              <Tooltip>
                <TooltipTrigger asChild>
                  <div className="w-8 h-8 flex items-center justify-center">
                    <DockIcon
                      onClick={handleTranslateToEnglish}
                      className={cn(isTranslating && "animate-pulse")}
                    >
                      <Languages className={cn("h-4 w-4", isTranslating && "animate-spin")} />
                    </DockIcon>
                  </div>
                </TooltipTrigger>
                <TooltipContent side="left" sideOffset={10}>
                  <p>{t("translateToEnglish.tooltip")}</p>
                </TooltipContent>
              </Tooltip>

              <div className="w-full h-[1px] bg-gray-200" />

              <Tooltip>
                <TooltipTrigger asChild>
                  <div className="w-8 h-8 flex items-center justify-center">
                    <DockIcon
                      onClick={toggleSidePanel}
                      className={cn(
                        !sidePanelCollapsed && [
                          "bg-primary text-primary-foreground",
                          "hover:bg-primary/90 dark:hover:bg-primary/90",
                          "shadow-sm"
                        ]
                      )}
                    >
                      {sidePanelCollapsed ? <PanelRightClose size={20} /> : <PanelRightOpen size={20} />}
                    </DockIcon>
                  </div>
                </TooltipTrigger>
                <TooltipContent side="left" sideOffset={10}>
                  <p>
                    {sidePanelCollapsed
                      ? t("sidePanel.expand")
                      : t("sidePanel.collapse")}
                  </p>
                </TooltipContent>
              </Tooltip>

              <Tooltip>
                <TooltipTrigger asChild>
                  <div className="w-8 h-8 flex items-center justify-center">
                    <DockIcon
                      onClick={toggleEditPanel}
                      className={cn(
                        !editPanelCollapsed && [
                          "bg-primary text-primary-foreground",
                          "hover:bg-primary/90 dark:hover:bg-primary/90",
                          "shadow-sm"
                        ]
                      )}
                    >
                      <Edit2 size={20} />
                    </DockIcon>
                  </div>
                </TooltipTrigger>
                <TooltipContent side="left" sideOffset={10}>
                  {editPanelCollapsed
                    ? t("editPanel.expand")
                    : t("editPanel.collapse")}
                </TooltipContent>
              </Tooltip>

              <Tooltip>
                <TooltipTrigger asChild>
                  <div className="w-8 h-8 flex items-center justify-center">
                    <DockIcon
                      onClick={togglePreviewPanel}
                      className={cn(
                        !previewPanelCollapsed && [
                          "bg-primary text-primary-foreground",
                          "hover:bg-primary/90 dark:hover:bg-primary/90",
                          "shadow-sm"
                        ]
                      )}
                    >
                      <Eye size={20} />
                    </DockIcon>
                  </div>
                </TooltipTrigger>
                <TooltipContent side="left" sideOffset={10}>
                  {previewPanelCollapsed
                    ? t("previewPanel.expand")
                    : t("previewPanel.collapse")}
                </TooltipContent>
              </Tooltip>

              <div className="w-full h-[1px] bg-gray-200" />

              <Tooltip>
                <TooltipTrigger asChild>
                  <div className="w-8 h-8 flex items-center justify-center">
                    <DockIcon onClick={() => router.push("/app/dashboard")}>
                      <Home className="h-4 w-4" />
                    </DockIcon>
                  </div>
                </TooltipTrigger>
                <TooltipContent side="left" sideOffset={10}>
                  <p>{t("backToDashboard")}</p>
                </TooltipContent>
              </Tooltip>

              <Tooltip>
                <TooltipTrigger asChild>
                  <div className="w-8 h-8 flex items-center justify-center">
                    <DockIcon onClick={handleGoGitHub}>
                      <Icons.gitHub className="h-[20px] w-[20px]" />
                    </DockIcon>
                  </div>
                </TooltipTrigger>
                <TooltipContent side="left" sideOffset={10}>
                  <p>{t("github")}</p>
                </TooltipContent>
              </Tooltip>
            </div>
          </Dock>
        </TooltipProvider>

        <MagicThread height={60} />
        
        <div className="w-[56px] flex justify-center">
          <FAQDialog />
        </div>
      </div>
    </>
  );
};

export default PreviewDock;
