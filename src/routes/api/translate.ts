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

export const Route = createFileRoute("/api/translate")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        try {
          const body = await request.json();
          const { apiKey, model, modelType, apiEndpoint, resumeData } = body as {
            apiKey: string;
            model: string;
            modelType: AIModelType;
            apiEndpoint?: string;
            resumeData: any;
          };

          const modelConfig = AI_MODEL_CONFIGS[modelType as AIModelType];
          if (!modelConfig) {
            throw new Error("Invalid model type");
          }

          // We extract only the content fields that need translation to minimize token usage and avoid AI hallucination.
          const translateInput = {
            basic: {
              title: resumeData.basic?.title || "",
              employementStatus: resumeData.basic?.employementStatus || "",
            },
            skillContent: resumeData.skillContent || "",
            selfEvaluationContent: resumeData.selfEvaluationContent || "",
            education: (resumeData.education || []).map((edu: any) => ({
              id: edu.id,
              school: edu.school || "",
              major: edu.major || "",
              degree: edu.degree || "",
              description: edu.description || "",
            })),
            experience: (resumeData.experience || []).map((exp: any) => ({
              id: exp.id,
              company: exp.company || "",
              position: exp.position || "",
              details: exp.details || "",
            })),
            projects: (resumeData.projects || []).map((proj: any) => ({
              id: proj.id,
              name: proj.name || "",
              role: proj.role || "",
              description: proj.description || "",
            })),
            customData: resumeData.customData || {},
          };

          const systemPrompt = `You are an expert CV/Resume translator and professional editor. Your task is to translate the provided resume data into professional, idiomatic English.

Translation rules:
1. Translate all Chinese text to English.
2. DO NOT perform a literal word-for-word translation. Instead, translate semantically to match English CV conventions and professional idioms:
   - Use strong professional action verbs in the past tense for work experiences and projects (e.g., "Led", "Designed", "Optimized", "Spearheaded", "Implemented", "Analyzed").
   - Use industry-standard professional terminology (e.g., change "Web前端开发" to "Frontend Engineer" or "Web Developer").
   - Translate university names, majors, and degrees using official/standard English names (e.g., "计算机科学与技术" -> "Computer Science and Technology", "学士学位" -> "Bachelor's Degree").
3. Preserve the exact layout and structure of the input fields.
4. Keep the original IDs intact (e.g., for education, experience, projects).
5. For the Markdown text fields (like skillContent, selfEvaluationContent), preserve all Markdown formatting (lists, bold text, headers) exactly.
6. For the HTML text fields (like experience.details), preserve all HTML tags (like <ul>, <li>, <strong>) exactly.
7. Only translate the fields value, keeping keys and identifiers unchanged.

Return Format:
You must return ONLY a valid, parseable JSON object matching the exact keys and structure provided. Do not wrap the JSON in Markdown code blocks (e.g., no \`\`\`json), and do not include any introductory or concluding text.`;

          const userContent = JSON.stringify(translateInput);

          if (modelType === "gemini") {
            const geminiModel = model || "gemini-flash-latest";
            const modelInstance = getGeminiModelInstance({
              apiKey,
              model: geminiModel,
              systemInstruction: systemPrompt,
              generationConfig: {
                temperature: 0.1,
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
          console.error("Error in resume translation:", error);
          return Response.json(
            { error: formatGeminiErrorMessage(error) },
            { status: 500 }
          );
        }
      }
    }
  }
});
