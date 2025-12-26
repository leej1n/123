
// @google/genai coding guidelines: Always use import {GoogleGenAI} from "@google/genai";
import { GoogleGenAI, Type } from "@google/genai";
import { SYSTEM_INSTRUCTION } from "../constants";
import { InfographicResponse, TemplateImage } from "../types";

// Helper to convert file to base64 for multimodal input
const fileToPart = async (file: File) => {
  return new Promise<{ inlineData: { data: string; mimeType: string } }>((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      const base64String = (reader.result as string).split(',')[1];
      resolve({
        inlineData: {
          data: base64String,
          mimeType: file.type,
        },
      });
    };
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
};

// Retry helper function with exponential backoff for API robustness
const retryWithBackoff = async <T>(
  operation: () => Promise<T>,
  maxRetries: number = 3,
  initialDelay: number = 1000
): Promise<T> => {
  let retries = 0;
  while (true) {
    try {
      return await operation();
    } catch (error: any) {
      const msg = error.message || JSON.stringify(error);
      const isRetryable = msg.includes("429") || msg.includes("503") || msg.includes("Overloaded");

      if (isRetryable && retries < maxRetries) {
        retries++;
        const delay = initialDelay * Math.pow(2, retries - 1);
        console.warn(`API Error (${msg}). Retrying in ${delay}ms... (Attempt ${retries}/${maxRetries})`);
        await new Promise((resolve) => setTimeout(resolve, delay));
        continue;
      }
      throw error;
    }
  }
};

/**
 * FEATURE 1: ANALYZE VISUAL STYLE
 */
export const analyzeVisualStyle = async (imageFile: File): Promise<string> => {
  return retryWithBackoff(async () => {
    const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
    const model = "gemini-3-pro-preview";

    const imagePart = await fileToPart(imageFile);
    const prompt = `
      Bạn là chuyên gia Art Director. Hãy phân tích hình ảnh này để trích xuất "Visual Style DNA" dùng cho việc tạo ảnh (Image Generation Prompt).
      Hãy trả về 1 đoạn văn mô tả súc tích (dưới 100 từ) bao gồm:
      1. Bảng màu (Color Palette & Hex codes nếu có).
      2. Phong cách đồ họa (Ví dụ: Minimalist, Cyberpunk, Watercolor, Corporate 3D, Hand-drawn...).
      3. Bố cục & Ánh sáng (Layout & Lighting).
      4. Typography Vibe (Bold, Serif, Modern...).
      
      Output định dạng: "STYLE DNA: [Mô tả chi tiết style...]"
    `;

    const response = await ai.models.generateContent({
      model,
      contents: { parts: [imagePart, { text: prompt }] }
    });

    return response.text || "Không thể phân tích style.";
  });
};

/**
 * FEATURE 2: GENERATE PLAN
 */
export const generateInfographicPlan = async (
  textInput: string, 
  imageFiles: File[] = [],
  targetRatio: string = "1:1",
  targetSlideCount?: number,
  customStyle?: string
): Promise<InfographicResponse> => {
  return retryWithBackoff(async () => {
    const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
    const model = "gemini-3-pro-preview";

    const parts: any[] = [];
    
    if (imageFiles && imageFiles.length > 0) {
      for (const file of imageFiles) {
        parts.push(await fileToPart(file));
      }
      parts.push({ text: `Đây là ${imageFiles.length} ảnh đầu vào (Input Images). Hãy xử lý theo hướng dẫn: OCR lấy nội dung từ TẤT CẢ các ảnh này và tổng hợp lại.` });
    }

    if (textInput) {
      parts.push({ text: `Nội dung văn bản bổ sung (Text Input): ${textInput}` });
    }

    if (parts.length === 0) {
        throw new Error("Vui lòng cung cấp nội dung hoặc hình ảnh.");
    }

    let constraintPrompt = `\n[QUAN TRỌNG] Yêu cầu thiết kế:\n- Tỷ lệ khung hình: ${targetRatio}.`;
    
    if (targetSlideCount && targetSlideCount > 0) {
        constraintPrompt += `\n- Số lượng slide yêu cầu: CHÍNH XÁC ${targetSlideCount} slide (bao gồm cả ảnh bìa). Hãy phân bổ/gộp/tách nội dung sao cho vừa đủ ${targetSlideCount} phần.`;
    }

    if (customStyle) {
        constraintPrompt += `\n\n[STYLE OVERRIDE ACTIVATED]
        BỎ QUA Style mặc định trong System Instruction.
        Sử dụng Style DNA sau đây cho toàn bộ Prompt Render:
        "${customStyle}"`;
    }

    parts.push({ text: constraintPrompt });
    
    const response = await ai.models.generateContent({
      model,
      contents: { parts },
      config: {
        systemInstruction: SYSTEM_INSTRUCTION,
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            nguon_du_lieu: { type: Type.STRING },
            phan_tich_context: { type: Type.STRING },
            aspect_ratio: { type: Type.STRING },
            danh_sach_prompts: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  id: { type: Type.INTEGER },
                  noi_dung_vi: { type: Type.STRING },
                  prompt_render: { type: Type.STRING },
                },
                required: ["id", "noi_dung_vi", "prompt_render"]
              }
            }
          },
          required: ["phan_tich_context", "danh_sach_prompts", "aspect_ratio"]
        }
      }
    });

    const json = JSON.parse(response.text || "{}");
    return json as InfographicResponse;
  });
};

/**
 * FEATURE 3: GENERATE DESIGN TEMPLATES (PHÔI)
 * Generates 3 layout variations based on CONTENT CONTEXT.
 */
export const generateDesignTemplates = async (
  contextTopic: string,
  styleDescription: string, 
  aspectRatio: string
): Promise<TemplateImage[]> => {
  // We generate 3 variations in parallel
  const variations = [
    { name: "Clean Minimalist", promptSuffix: "Style: High-end Minimalist, lots of whitespace. Background: Very subtle pattern related to the topic." },
    { name: "Creative 3D", promptSuffix: "Style: 3D Abstract Shapes, Soft Lighting, Pastel Colors. Background: Depth of field elements related to the topic." },
    { name: "Modern Corporate", promptSuffix: "Style: Professional, Grid Layout, Geometric Shapes. Background: Clean gradient with topic-related watermark." }
  ];

  const promises = variations.map(async (v, index) => {
    return retryWithBackoff(async () => {
      const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
      const model = "gemini-3-pro-image-preview";

      const validRatios = ["1:1", "3:4", "4:3", "9:16", "16:9"];
      const finalRatio = validRatios.includes(aspectRatio) ? aspectRatio : "1:1";

      const prompt = `
        Design a MASTER SLIDE TEMPLATE (Phôi nền) for a presentation about: "${contextTopic}".
        
        CRITICAL LAYOUT RULES (Do not deviate):
        1. **BRANDING (MANDATORY):** 
           - Render text "#HoangAI" clearly in the TOP-LEFT corner.
           - Render text "#VisionEdu" clearly in the BOTTOM-RIGHT corner.
        2. **BACKGROUND:** create a beautiful, aesthetic background relevant to "${contextTopic}". 
           (e.g., if Math: subtle geometric formulas; if Nature: soft leaves; if Business: tech lines).
           - Keep the center area CLEAN and EMPTY (or semi-transparent white box) for adding text later.
        3. **NO BODY TEXT:** Do NOT write the main content yet. Just the logos and the background design.
        4. **FRAMES:** You CAN draw empty rounded rectangles or card containers where text will go later.
        
        Style DNA: ${styleDescription}
        Variation: ${v.promptSuffix}
      `;

      const response = await ai.models.generateContent({
        model,
        contents: { parts: [{ text: prompt }] },
        config: {
          imageConfig: {
            aspectRatio: finalRatio as any,
            imageSize: "1K"
          }
        }
      });

      let imageUrl = "";
      for (const candidate of response.candidates || []) {
        for (const part of candidate.content.parts) {
          if (part.inlineData) {
            imageUrl = `data:${part.inlineData.mimeType};base64,${part.inlineData.data}`;
          }
        }
      }
      
      if (!imageUrl) throw new Error("No template generated");

      return {
        id: index + 1,
        styleName: v.name,
        imageUrl: imageUrl
      } as TemplateImage;
    });
  });

  return await Promise.all(promises);
};

/**
 * FEATURE 4: RENDER IMAGE WITH TEMPLATE REFERENCE
 * Uses the selected template as a base image and overlays content.
 */
export const renderInfographicImage = async (
  prompt: string, 
  aspectRatio: string = "1:1",
  templateImageBase64?: string
): Promise<string> => {
  return retryWithBackoff(async () => {
    const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
    const model = "gemini-3-pro-image-preview"; 
    
    const validRatios = ["1:1", "3:4", "4:3", "9:16", "16:9"];
    const finalRatio = validRatios.includes(aspectRatio) ? aspectRatio : "1:1";

    const parts: any[] = [];
    
    // If a template is provided, pass it as the first part (Image-to-Image)
    if (templateImageBase64) {
      const base64Data = templateImageBase64.replace(/^data:image\/\w+;base64,/, "");
      parts.push({
        inlineData: {
            data: base64Data,
            mimeType: "image/png"
        }
      });
      
      // STRICT INSTRUCTION TO FREEZE BACKGROUND
      parts.push({ 
        text: `
        [IMAGE EDITING MODE]
        Input Image is the MASTER TEMPLATE (Phôi).
        
        MANDATORY RULES:
        1. **FREEZE BACKGROUND & LOGOS:** Keep the background design, colors, and the logos (#HoangAI, #VisionEdu) EXACTLY as they are in the input image. DO NOT CHANGE THEM.
        2. **INSERT CONTENT:** Inside the empty containers/center area of the Input Image, render the following content:
        
        ${prompt}
        
        3. **TYPOGRAPHY:** Use clear, bold Vietnamese text for headers. Ensure high contrast against the template background.
        4. **ICON:** Add a 3D isometric icon relevant to the content if specified in the prompt.
        ` 
      });
    } else {
      parts.push({ text: prompt });
    }

    const response = await ai.models.generateContent({
      model,
      contents: { parts },
      config: {
        imageConfig: {
          aspectRatio: finalRatio as any,
          imageSize: "1K"
        }
      }
    });

    for (const candidate of response.candidates || []) {
      for (const part of candidate.content.parts) {
        if (part.inlineData) {
          return `data:${part.inlineData.mimeType};base64,${part.inlineData.data}`;
        }
      }
    }
    throw new Error("No image data found in response.");
  });
};
