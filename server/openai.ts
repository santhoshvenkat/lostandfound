import OpenAI from "openai";

// the newest OpenAI model is "gpt-4o" which was released May 13, 2024. do not change this unless explicitly requested by the user
// Initialize OpenAI client only if API key is provided
let openai: OpenAI | null = null;
let openaiAvailable = false;

const apiKey = process.env.OPENAI_API_KEY || process.env.OPENAI_API_KEY_ENV_VAR || "";
if (apiKey && apiKey.length > 0) {
  openai = new OpenAI({ 
    apiKey: apiKey
  });
  openaiAvailable = true;
  console.log('OpenAI initialized');
} else {
  console.log('No OpenAI API key found, AI features disabled');
}

export interface ImageAnalysisResult {
  detectedItems: string[];
  suggestedTitle: string;
  description: string;
  category: string;
  confidence: number;
}

export async function analyzeItemImage(base64Image: string): Promise<ImageAnalysisResult> {
  // Return mock data if OpenAI is not available
  if (!openaiAvailable || !openai) {
    console.log('OpenAI not available, returning mock analysis');
    return {
      detectedItems: ['Unknown Item'],
      suggestedTitle: 'Item Found/Lost',
      description: 'Item analysis unavailable (no AI service configured)',
      category: 'other',
      confidence: 0.5
    };
  }

  try {
    const response = await openai.chat.completions.create({
      model: "gpt-4o",
      messages: [
        {
          role: "system",
          content: "You are an expert at analyzing images of lost and found items. Analyze the image and provide detailed information about the item in JSON format. Focus on distinctive features that would help identify the item."
        },
        {
          role: "user",
          content: [
            {
              type: "text",
              text: "Analyze this image and provide: detected items (array), suggested title (string), description (string), category (electronics/accessories/clothing/bags/jewelry/documents/other), and confidence (0-1). Respond with JSON in this format: { 'detectedItems': [], 'suggestedTitle': '', 'description': '', 'category': '', 'confidence': 0.95 }"
            },
            {
              type: "image_url",
              image_url: {
                url: `data:image/jpeg;base64,${base64Image}`
              }
            }
          ],
        },
      ],
      response_format: { type: "json_object" },
      max_tokens: 500,
    });

    const result = JSON.parse(response.choices[0].message.content || "{}");
    
    return {
      detectedItems: result.detectedItems || [],
      suggestedTitle: result.suggestedTitle || "Unknown Item",
      description: result.description || "",
      category: result.category || "other",
      confidence: Math.max(0, Math.min(1, result.confidence || 0.5)),
    };
  } catch (error) {
    console.error("Error analyzing image:", error);
    throw new Error("Failed to analyze image: " + (error as Error).message);
  }
}

export async function generateImageEmbedding(imageDescription: string): Promise<number[]> {
  // Return empty array if OpenAI is not available
  if (!openaiAvailable || !openai) {
    console.log('OpenAI not available, returning empty embedding');
    return [];
  }

  try {
    const response = await openai.embeddings.create({
      model: "text-embedding-3-small",
      input: imageDescription,
    });

    return response.data[0].embedding;
  } catch (error) {
    console.error("Error generating embedding:", error);
    throw new Error("Failed to generate embedding: " + (error as Error).message);
  }
}

export async function generateSearchDescription(query: string): Promise<string> {
  // Return original query if OpenAI is not available
  if (!openaiAvailable || !openai) {
    console.log('OpenAI not available, returning original query');
    return query;
  }

  try {
    const response = await openai.chat.completions.create({
      model: "gpt-4o",
      messages: [
        {
          role: "system",
          content: "Convert the user's search query into a detailed description that would match similar lost/found items. Focus on key identifying features."
        },
        {
          role: "user",
          content: `Convert this search query into a detailed item description: "${query}"`
        }
      ],
      max_tokens: 200,
    });

    return response.choices[0].message.content || query;
  } catch (error) {
    console.error("Error generating search description:", error);
    return query;
  }
}
