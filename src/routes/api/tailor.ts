import { createFileRoute } from "@tanstack/react-router";
import { AIModelType, AI_MODEL_CONFIGS } from "@/config/ai";
import { formatGeminiErrorMessage, getGeminiModelInstance } from "@/lib/server/gemini";

const parseUpstreamError = (raw: string, fallback: string) => {
  if (!raw) return { message: fallback };
  try {
    const data = JSON.parse(raw) as {
      error?: { message?: string; code?: string };
      message?: string;
    };
    return {
      message: data.error?.message || data.message || fallback,
      code: data.error?.code
    };
  } catch {
    return { message: raw };
  }
};

export const Route = createFileRoute("/api/tailor")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        try {
          const body = await request.json();
          const {
            apiKey,
            model,
            modelType,
            apiEndpoint,
            resumeData,
            jobDescription,
            allowFictional
          } = body as {
            apiKey: string;
            model: string;
            modelType: AIModelType;
            apiEndpoint?: string;
            resumeData: any;
            jobDescription: string;
            allowFictional: boolean;
          };

          const modelConfig = AI_MODEL_CONFIGS[modelType as AIModelType];
          if (!modelConfig) {
            throw new Error("Invalid model type");
          }

          const systemPrompt = `你是一个极为专业的求职简历针对性优化专家。你的任务是深入分析用户提供的招聘要求 (JD)，并对用户的简历进行针对性调整，以大大提升其简历被目标职位筛选通过并获得面试的机率。

你将接收以下数据：
1. resumeData: 用户的简历主要结构体。
2. jobDescription: 目标职位的招聘要求 (JD) 文本。
3. allowFictional: ${allowFictional ? "true" : "false"}。

### 优化指令（必须遵守）：
1. 分析 JD 中的核心技术栈、必备及加分项、工作职能、业务指标等关键信息。
2. 对用户的“专业技能” (skillContent) 和“自我评价” (selfEvaluationContent) 进行改写，必须高度契合 JD 的关键术语和要求。
3. 遍历原有的工作经历 (experience) 和项目经历 (projects) 描述，进行深度润色。你需要突出体现用户在这些经历中是如何运用了与 JD 吻合的技术栈、方法论、以及达成了哪些量化的业务结果（比如提升性能XX%、优化流程、减少成本等）。必须保留原有的经历 ID 并且原样返回，以便比对。
4. 如果 allowFictional 为 true，你可以根据 JD 中不可或缺的而在原简历中缺失的技能/经验，新增 1-2 条“合理编造”的工作经历或项目经历。如果为 false，则【绝对禁止】无中生有编造不存在的经历、公司、项目、教育或技能；只能优化润色已有的经历文案。

### 返回格式约束：
你必须【仅仅】返回一个合法的、可以被解析的 JSON 对象，不能包含任何 Markdown 格式包裹（比如不要 \`\`\`json），不能有前言、后记、总结或说明文字。

返回的 JSON 结构如下：
{
  "skillContent": "修改后的专业技能 Markdown 文本",
  "selfEvaluationContent": "修改后的自我评价文本",
  "experienceUpdates": [
    {
      "id": "原工作经历ID",
      "company": "原公司名（保持不变）",
      "position": "优化后的职位（可微调以更贴合JD，但不能无中生有）",
      "date": "原工作时间（保持不变）",
      "details": "修改润色后的工作描述HTML文本（通常使用 <ul><li> 结构）"
    }
  ],
  "projectUpdates": [
    {
      "id": "原项目ID",
      "name": "原项目名（保持不变）",
      "role": "优化后的项目角色",
      "date": "原项目时间（保持不变）",
      "description": "修改润色后的项目描述HTML/Markdown文本（通常包含技术栈与项目成果描述）"
    }
  ],
  "newExperience": [
    // 只有当 allowFictional 为 true 且确实有必要新增时才填充，否则返回空数组 []
    {
      "company": "生成的一个合理的、符合技术周期的公司名称",
      "position": "匹配该 JD 的职位",
      "date": "合理的时间段（注意不能与原有工作时间严重重叠）",
      "details": "生成的符合 JD 要求的工作职责描述HTML文本"
    }
  ],
  "newProjects": [
    // 只有当 allowFictional 为 true 且确实有必要新增时才填充，否则返回空数组 []
    {
      "name": "生成的符合该 JD 技术栈的项目名称",
      "role": "项目主要开发负责人",
      "date": "合理的时间段",
      "description": "生成的包含技术架构、核心实现、性能量化成果的项目描述Markdown文本"
    }
  ]
}`;

          const userContent = JSON.stringify({
            resumeData: {
              skillContent: resumeData.skillContent,
              selfEvaluationContent: resumeData.selfEvaluationContent,
              experience: resumeData.experience || [],
              projects: resumeData.projects || []
            },
            jobDescription
          });

          if (modelType === "gemini") {
            const geminiModel = model || "gemini-flash-latest";
            const modelInstance = getGeminiModelInstance({
              apiKey,
              model: geminiModel,
              systemInstruction: systemPrompt,
              generationConfig: {
                temperature: 0.2,
                responseMimeType: "application/json",
              },
            });

            const result = await modelInstance.generateContent(userContent);
            const text = result.response.text() || "";

            return Response.json({
              choices: [
                {
                  message: {
                    content: text,
                  },
                },
              ],
            });
          }

          const response = await fetch(modelConfig.url(apiEndpoint), {
            method: "POST",
            headers: modelConfig.headers(apiKey),
            body: JSON.stringify({
              model: modelConfig.requiresModelId ? model : modelConfig.defaultModel,
              response_format: {
                type: "json_object"
              },
              messages: [
                {
                  role: "system",
                  content: systemPrompt
                },
                {
                  role: "user",
                  content: userContent
                }
              ]
            })
          });

          const raw = await response.text();
          if (!response.ok) {
            const fallbackMessage = `Upstream API error: ${response.status} ${response.statusText}`;
            const parsedError = parseUpstreamError(raw, fallbackMessage);
            return Response.json(
              { error: parsedError },
              { status: response.status }
            );
          }

          let data: unknown;
          try {
            data = raw ? JSON.parse(raw) : {};
          } catch {
            return Response.json(
              { error: "Invalid upstream response: expected JSON payload" },
              { status: 502 }
            );
          }

          return Response.json(data);
        } catch (error) {
          console.error("Error in resume tailoring:", error);
          return Response.json(
            { error: formatGeminiErrorMessage(error) },
            { status: 500 }
          );
        }
      }
    }
  }
});
