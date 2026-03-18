interface BedrockConfig {
  temperature?: number;
  maxTokens?: number;
}

interface BedrockResponse {
  output: {
    message: {
      role: string;
      content: Array<{ text: string }>;
    };
  };
  stopReason: string;
  usage: {
    inputTokens: number;
    outputTokens: number;
    totalTokens: number;
  };
}

const MAX_RETRIES = 3;
const BASE_DELAY_MS = 1000;

export async function callBedrock(
  system: string,
  userMessage: string,
  config?: BedrockConfig
): Promise<string> {
  const token = process.env.AWS_BEARER_TOKEN_BEDROCK;
  const region = process.env.BEDROCK_REGION || "ap-south-1";
  const modelId =
    process.env.BEDROCK_MODEL_ID ||
    "apac.anthropic.claude-sonnet-4-20250514-v1:0";

  if (!token) {
    throw new Error("AWS_BEARER_TOKEN_BEDROCK environment variable is not set");
  }

  const url = `https://bedrock-runtime.${region}.amazonaws.com/model/${encodeURIComponent(modelId)}/converse`;

  const body = {
    system: [{ text: system }],
    messages: [
      {
        role: "user",
        content: [{ text: userMessage }],
      },
    ],
    inferenceConfig: {
      temperature: config?.temperature ?? 0.3,
      maxTokens: config?.maxTokens ?? 1024,
    },
  };

  for (let attempt = 0; attempt < MAX_RETRIES; attempt++) {
    try {
      const response = await fetch(url, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(body),
      });

      if (response.status === 429) {
        const delay = BASE_DELAY_MS * Math.pow(2, attempt);
        await new Promise((resolve) => setTimeout(resolve, delay));
        continue;
      }

      if (!response.ok) {
        const errorText = await response.text();
        throw new Error(
          `Bedrock API error (${response.status}): ${errorText}`
        );
      }

      const data: BedrockResponse = await response.json();
      return data.output.message.content[0].text;
    } catch (error) {
      if (attempt === MAX_RETRIES - 1) throw error;
      const delay = BASE_DELAY_MS * Math.pow(2, attempt);
      await new Promise((resolve) => setTimeout(resolve, delay));
    }
  }

  throw new Error("Bedrock API: max retries exceeded");
}
