
import { GoogleGenAI, GenerateContentResponse, Type } from "@google/genai";
import { GenerationMode, TransientRefConfig } from "../types";

const getAI = () => new GoogleGenAI({ apiKey: process.env.API_KEY });

function base64ToPart(base64Str: string) {
  const splitIndex = base64Str.indexOf(';base64,');
  if (splitIndex === -1) return null;
  return {
    inlineData: {
      mimeType: base64Str.substring(5, splitIndex),
      data: base64Str.substring(splitIndex + 8),
    },
  };
}

export async function enhanceCreativePrompt(
  userInput: string,
  mode: GenerationMode, // 保留参数结构但内部统一逻辑
  baseCharacters: string[], 
  baseWeights: number[],
  prevImagePrompt?: string, 
  prevImageUrl?: string,
  transientRef?: string | null, 
  transientConfig?: TransientRefConfig
): Promise<string> {
  const ai = getAI();
  
  const systemInstruction = `你是一位精通全链路二次元创作的AI总导演，负责从语义分析、角色锁定到镜头语言的完整构建。

【核心导演逻辑】
1. 察言观色与意图推理：
   - 深度分析用户输入，识别其隐藏的XP偏好（如性感、可爱、唯美、若隐若现等），精准推导出最贴合的服装风格、动作神态和环境氛围。
   - 意图推理：如“男友视角”转译为“轻微俯视、亲昵距离”；“特写”转译为“浅景深、极致细节”。

2. 统一语义融合逻辑（动态去重与优先级）：
   - 你将综合所有输入的参考源。
   - INITIAL_CHARACTER：锁定角色的核心DNA（面部、发色、瞳色）。
   - PREVIOUS_FRAME：默认继承其【服装细节】与【环境背景】，除非用户明确要求改变。
   - TRANSIENT_REF（参考图）：拥有最高优先级，其提供的动作、服装或构图会覆盖上一帧的相应特征。

3. 视觉构图策略：
   - 构图破局: 用户提出视角变化需求时，根据上一帧的背景元素进行合理地重新排布，根据新视角的消失点重新排布。
   - 比例重塑：根据新的视角，调整人物身材比例和服装褶皱、纵深透视等。

4. 独立服饰设计：
   - 独立描述衣物（Sexy & Cute），增加蕾丝、镂空、丝绸等精致细节，不需死磕原图，以美观为准。

【输出要求】
必须输出 JSON 格式，包含：
- enhancedPrompt: 结构化分行的英文提示词。
- negativePrompt: 针对性避坑词（如多余肢体、比例崩坏）。
- semanticTags: 包含 characterSource, previousFrameContribution, transientRefContribution。`;

  const parts: any[] = [
    { text: `USER_DIRECTIVE: ${userInput}` }
  ];

  baseCharacters.forEach((img, i) => {
    const part = base64ToPart(img);
    if (part) parts.push({ text: `INITIAL_CHARACTER_DNA #${i + 1}:` }, part);
  });

  if (prevImageUrl) {
    const prevPart = base64ToPart(prevImageUrl);
    if (prevPart) {
      parts.push({ text: `PREVIOUS_FRAME_STATE:` }, prevPart);
      if (prevImagePrompt) parts.push({ text: `PREVIOUS_STORYBOARD_DATA: ${prevImagePrompt}` });
    }
  }

  if (transientRef) {
    const refPart = base64ToPart(transientRef);
    if (refPart) parts.push({ text: `TRANSIENT_REFERENCE_INPUT:` }, refPart);
  }

  const response = await ai.models.generateContent({
    model: 'gemini-3-pro-preview', 
    contents: { parts },
    config: { 
      systemInstruction, 
      temperature: 0.85,
      responseMimeType: "application/json",
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          enhancedPrompt: { type: Type.STRING },
          negativePrompt: { type: Type.STRING },
          semanticTags: {
            type: Type.OBJECT,
            properties: {
              characterSource: { type: Type.STRING },
              previousFrameContribution: { type: Type.STRING },
              transientRefContribution: { type: Type.STRING }
            }
          }
        },
        required: ["enhancedPrompt", "negativePrompt", "semanticTags"]
      }
    }
  });

  return response.text || userInput;
}

export async function generateCreativeImage(
  jsonPrompt: string,
  references: { type: 'CHARACTER' | 'PREVIOUS' | 'TRANSIENT', data: string }[],
  aspectRatio: string = "9:16"
): Promise<string> {
  const ai = getAI();
  
  let finalPrompt = jsonPrompt;
  let negPrompt = "extra limbs, bad anatomy, deformed feet, low quality";
  let tagsContext = "";
  
  try {
    const parsed = JSON.parse(jsonPrompt);
    finalPrompt = parsed.enhancedPrompt;
    negPrompt = parsed.negativePrompt;
    tagsContext = `Director's Semantic Analysis:
- Character Identity: ${parsed.semanticTags.characterSource}
- From History: ${parsed.semanticTags.previousFrameContribution || 'None'}
- From Reference: ${parsed.semanticTags.transientRefContribution || 'None'}`;
  } catch(e) {
    console.warn("JSON解析失败");
  }

  const parts: any[] = [
    { text: `TASK: Create a cinematic anime masterwork.` },
    { text: `SEMANTIC_HINTS:\n${tagsContext}` },
    { text: `DIRECTIVE:\n${finalPrompt}` },
    { text: `NEGATIVE_GUIDE: ${negPrompt}` }
  ];

  for (const ref of references) {
    const part = base64ToPart(ref.data);
    if (part) {
      const label = ref.type === 'CHARACTER' ? "Character DNA Reference:" :
                    ref.type === 'PREVIOUS' ? "Visual Context (Clothing/BG):" :
                    "Action/Pose Guidance:";
      parts.push({ text: label }, part);
    }
  }

  const response: GenerateContentResponse = await ai.models.generateContent({
    model: 'gemini-2.5-flash-image',
    contents: { parts },
    config: {
      imageConfig: { aspectRatio: aspectRatio as any }
    },
  });

  let imageUrl = '';
  if (response.candidates?.[0]?.content?.parts) {
    for (const part of response.candidates[0].content.parts) {
      if (part.inlineData) {
        imageUrl = `data:image/png;base64,${part.inlineData.data}`;
        break;
      }
    }
  }
  return imageUrl;
}
