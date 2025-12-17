// src/lib/tripo.ts

interface TripoTaskResponse {
  data: {
    task_id: string;
  };
}

interface TripoStatusResponse {
  data: {
    status: 'success' | 'failed' | 'running' | 'pending';
    output?: {
      models: Array<{
        url: string;
        format: string;
      }>;
    };
    message?: string;
  };
}

const TRIPO_API_URL = 'https://api.tripo3d.ai/v2/openapi';

/**
 * Creates a new 3D generation task with Tripo AI.
 * @param prompt The text prompt for the 3D model.
 * @returns The task ID.
 */
async function createTripoTask(prompt: string): Promise<string> {
  const apiKey = process.env.TRIPO_API_KEY;
  if (!apiKey) {
    throw new Error('TRIPO_API_KEY is not set in environment variables.');
  }

  console.log('Creating Tripo task with prompt:', prompt);

  const response = await fetch(`${TRIPO_API_URL}/task`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      type: 'text_to_model',
      prompt: prompt,
    }),
  });

  if (!response.ok) {
    const errorBody = await response.text();
    console.error('Failed to create Tripo task:', response.status, errorBody);
    throw new Error(`Failed to create Tripo task: ${response.statusText}`);
  }

  const result: TripoTaskResponse = await response.json();
  console.log('Tripo task created successfully:', result.data.task_id);
  return result.data.task_id;
}

/**
 * Checks the status of a Tripo AI generation task.
 * @param taskId The ID of the task to check.
 * @returns The full task status response.
 */
async function checkTripoStatus(taskId: string): Promise<TripoStatusResponse> {
  const apiKey = process.env.TRIPO_API_KEY;
  if (!apiKey) {
    throw new Error('TRIPO_API_KEY is not set in environment variables.');
  }

  const response = await fetch(`${TRIPO_API_URL}/task/${taskId}`, {
    method: 'GET',
    headers: {
      'Authorization': `Bearer ${apiKey}`,
    },
  });

  if (!response.ok) {
    const errorBody = await response.text();
    console.error('Failed to check Tripo task status:', response.status, errorBody);
    throw new Error(`Failed to check Tripo task status: ${response.statusText}`);
  }

  return response.json();
}

/**
 * A simple utility to wait for a specified amount of time.
 * @param ms Milliseconds to wait.
 */
const sleep = (ms: number) => new Promise(resolve => setTimeout(resolve, ms));

/**
 * Generates a 3D model from a text prompt using Tripo AI, handling the entire polling process.
 * @param prompt The text prompt for the 3D model.
 * @returns The URL of the generated .glb model.
 */
export async function generateModelFromPrompt(prompt: string): Promise<string> {
  try {
    const taskId = await createTripoTask(prompt);

    // Poll for the result
    while (true) {
      await sleep(2000); // Wait for 2 seconds before checking status
      console.log(`Polling status for task: ${taskId}`);
      const statusResponse = await checkTripoStatus(taskId);
      
      // Log the entire raw data object for debugging
      console.log('Full Tripo status response:', JSON.stringify(statusResponse.data, null, 2));

      const { status, output, message } = statusResponse.data;

      if (status === 'success') {
        const modelUrl = output?.pbr_model;
        if (modelUrl) {
          console.log('Model generation successful:', modelUrl);
          return modelUrl;
        } else {
          throw new Error('Task succeeded but no model URL was found in the output.');
        }
      } else if (status === 'failed') {
        console.error('Model generation failed:', message);
        throw new Error(`Model generation failed: ${message || 'Unknown error'}`);
      }
      // If status is 'pending' or 'running', the loop will continue.
    }
  } catch (error) {
    console.error('An error occurred during the 3D model generation process:', error);
    if (error instanceof Error) {
        throw new Error(error.message);
    }
    throw new Error('An unknown error occurred.');
  }
}

