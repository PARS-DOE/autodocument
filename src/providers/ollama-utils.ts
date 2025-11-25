import axios, { AxiosError } from 'axios';
import { DEFAULT_OLLAMA_CONFIG, getAvailableOllamaModels, getModelInfo } from './local-llm-config.js';

/**
 * Ollama server status
 */
export interface OllamaStatus {
  available: boolean;
  version?: string;
  models: string[];
  error?: string;
}

/**
 * Model pull progress
 */
export interface PullProgress {
  status: string;
  digest?: string;
  total?: number;
  completed?: number;
}

/**
 * Check if Ollama server is running
 * @param baseURL Ollama server URL (default: http://localhost:11434)
 * @returns Ollama status
 */
export async function checkOllamaAvailability(
  baseURL: string = DEFAULT_OLLAMA_CONFIG.baseURL
): Promise<OllamaStatus> {
  try {
    // Try to get Ollama version
    const versionResponse = await axios.get(`${baseURL}/api/version`, {
      timeout: 5000,
    });

    // List available models
    const modelsResponse = await axios.get(`${baseURL}/api/tags`, {
      timeout: 5000,
    });

    const models = modelsResponse.data.models?.map((m: any) => m.name) || [];

    return {
      available: true,
      version: versionResponse.data.version,
      models,
    };
  } catch (error: any) {
    const axiosError = error as AxiosError;

    if (axiosError.code === 'ECONNREFUSED') {
      return {
        available: false,
        models: [],
        error: 'Ollama server is not running. Start with: ollama serve',
      };
    }

    return {
      available: false,
      models: [],
      error: `Failed to connect to Ollama: ${error.message}`,
    };
  }
}

/**
 * Check if a specific model is available locally
 * @param modelName Model name to check
 * @param baseURL Ollama server URL
 * @returns True if model is available
 */
export async function isModelAvailable(
  modelName: string,
  baseURL: string = DEFAULT_OLLAMA_CONFIG.baseURL
): Promise<boolean> {
  const status = await checkOllamaAvailability(baseURL);
  return status.available && status.models.includes(modelName);
}

/**
 * Pull a model from Ollama registry
 * @param modelName Model name to pull
 * @param baseURL Ollama server URL
 * @param onProgress Progress callback
 */
export async function pullModel(
  modelName: string,
  baseURL: string = DEFAULT_OLLAMA_CONFIG.baseURL,
  onProgress?: (progress: PullProgress) => void
): Promise<void> {
  try {
    const response = await axios.post(
      `${baseURL}/api/pull`,
      { name: modelName },
      {
        timeout: 3600000, // 1 hour for large models
        responseType: 'stream',
      }
    );

    // Parse streaming response
    return new Promise((resolve, reject) => {
      let buffer = '';

      response.data.on('data', (chunk: Buffer) => {
        buffer += chunk.toString();
        const lines = buffer.split('\n');
        buffer = lines.pop() || '';

        for (const line of lines) {
          if (line.trim()) {
            try {
              const progress = JSON.parse(line);
              if (onProgress) {
                onProgress(progress);
              }

              if (progress.status === 'success') {
                resolve();
              }
            } catch (parseError) {
              // Ignore JSON parse errors
            }
          }
        }
      });

      response.data.on('end', () => {
        resolve();
      });

      response.data.on('error', (error: Error) => {
        reject(error);
      });
    });
  } catch (error: any) {
    throw new Error(`Failed to pull model ${modelName}: ${error.message}`);
  }
}

/**
 * Ensure a model is available, pull if needed
 * @param modelName Model name
 * @param baseURL Ollama server URL
 * @param autoPull Automatically pull if not available (default: true)
 * @returns True if model is ready
 */
export async function ensureModelAvailable(
  modelName: string,
  baseURL: string = DEFAULT_OLLAMA_CONFIG.baseURL,
  autoPull: boolean = true
): Promise<boolean> {
  // Check if model is already available
  const available = await isModelAvailable(modelName, baseURL);
  if (available) {
    console.error(`✅ Model ${modelName} is already available`);
    return true;
  }

  if (!autoPull) {
    console.error(`❌ Model ${modelName} is not available`);
    console.error(`   Run: ollama pull ${modelName}`);
    return false;
  }

  // Pull model
  console.error(`📥 Pulling model ${modelName}...`);
  console.error(`   This may take several minutes depending on model size`);

  await pullModel(modelName, baseURL, (progress) => {
    if (progress.status === 'downloading') {
      const percent = progress.completed && progress.total
        ? Math.round((progress.completed / progress.total) * 100)
        : 0;
      process.stderr.write(`\r   Progress: ${percent}%`);
    } else if (progress.status === 'verifying') {
      process.stderr.write('\r   Verifying...         ');
    } else if (progress.status === 'success') {
      process.stderr.write('\r✅ Model pulled successfully!\n');
    }
  });

  return true;
}

/**
 * Get recommended setup instructions
 * @param includeInstall Include Ollama installation instructions
 */
export function getSetupInstructions(includeInstall: boolean = true): string {
  let instructions = '\n🚀 Ollama Local LLM Setup Guide\n\n';

  if (includeInstall) {
    instructions += '1. Install Ollama:\n';
    instructions += '   • Windows/Mac: Download from https://ollama.com/download\n';
    instructions += '   • Linux: curl -fsSL https://ollama.com/install.sh | sh\n\n';
  }

  instructions += '2. Start Ollama server:\n';
  instructions += '   ollama serve\n\n';

  instructions += '3. Pull recommended model:\n';
  instructions += '   ollama pull qwen2.5-coder:14b  # Balanced (recommended)\n';
  instructions += '   # OR\n';
  instructions += '   ollama pull qwen2.5-coder:7b   # Fast alternative\n\n';

  instructions += '4. Configure Auto-Documenter:\n';
  instructions += '   export ENABLE_ROTATION=true\n';
  instructions += '   export PRIMARY_PROVIDER=ollama\n';
  instructions += '   export OLLAMA_MODEL=qwen2.5-coder:14b\n\n';

  instructions += '5. Test the setup:\n';
  instructions += '   node build/test-ollama.js\n\n';

  instructions += '💡 Benefits of Local LLM:\n';
  instructions += '   • Free unlimited usage\n';
  instructions += '   • Full privacy (no data sent to cloud)\n';
  instructions += '   • Faster for small models\n';
  instructions += '   • Works offline\n\n';

  return instructions;
}

/**
 * Print diagnostic information about Ollama setup
 */
export async function printDiagnostics(
  baseURL: string = DEFAULT_OLLAMA_CONFIG.baseURL
): Promise<void> {
  console.error('\n🔍 Ollama Diagnostics\n');
  console.error(`Server URL: ${baseURL}`);

  const status = await checkOllamaAvailability(baseURL);

  if (!status.available) {
    console.error(`\n❌ Status: NOT AVAILABLE`);
    console.error(`Error: ${status.error}\n`);
    console.error(getSetupInstructions());
    return;
  }

  console.error(`\n✅ Status: AVAILABLE`);
  console.error(`Version: ${status.version}`);
  console.error(`\nInstalled models (${status.models.length}):`);

  if (status.models.length === 0) {
    console.error('   (none)\n');
    console.error('💡 Install a recommended model:');
    console.error('   ollama pull qwen2.5-coder:14b\n');
  } else {
    for (const modelName of status.models) {
      const info = getModelInfo(modelName);
      if (info) {
        console.error(`   ✅ ${modelName} - ${info.description}`);
      } else {
        console.error(`   • ${modelName}`);
      }
    }
    console.error('');
  }

  // Check for recommended models
  const recommendedModels = [
    'qwen2.5-coder:14b',
    'qwen2.5-coder:7b',
    'codellama:13b',
  ];

  const missing = recommendedModels.filter(
    (m) => !status.models.includes(m)
  );

  if (missing.length > 0) {
    console.error('📋 Recommended models not yet installed:');
    for (const modelName of missing) {
      const info = getModelInfo(modelName);
      console.error(`   • ${modelName}`);
      if (info) {
        console.error(`     ${info.description}`);
        console.error(`     Install: ollama pull ${modelName}`);
      }
    }
    console.error('');
  }
}

/**
 * Test Ollama inference with a simple prompt
 * @param modelName Model to test
 * @param baseURL Ollama server URL
 */
export async function testInference(
  modelName: string,
  baseURL: string = DEFAULT_OLLAMA_CONFIG.baseURL
): Promise<{ success: boolean; response?: string; error?: string; timeMs?: number }> {
  try {
    const startTime = Date.now();

    const response = await axios.post(
      `${baseURL}/api/generate`,
      {
        model: modelName,
        prompt: 'Write a one-sentence description of what documentation is.',
        stream: false,
      },
      {
        timeout: 60000,
      }
    );

    const timeMs = Date.now() - startTime;

    return {
      success: true,
      response: response.data.response,
      timeMs,
    };
  } catch (error: any) {
    return {
      success: false,
      error: error.message,
    };
  }
}
