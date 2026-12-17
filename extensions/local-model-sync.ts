/**
 * Local Model Sync Extension
 * Automatically fetches available models from LM Studio local API
 * and updates ~/.pi/agent/models.json
 */

import { existsSync, readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { homedir } from "node:os";
import { dirname, join } from "node:path";
import type { ExtensionAPI } from "@earendil-works/pi-coding-agent";

interface LMStudioModel {
  type: string;
  publisher: string;
  key: string;
  display_name: string;
  architecture: string;
  quantization: {
    name: string;
    bits_per_weight: number;
  };
  size_bytes: number;
  params_string: string;
  loaded_instances: any[];
  max_context_length: number;
  format: string;
  capabilities?: {
    vision?: boolean;
    trained_for_tool_use?: boolean;
    reasoning?: {
      allowed_options: string[];
      default: string;
    };
  };
  description: string | null;
}

interface LMStudioModelsResponse {
  models: LMStudioModel[];
}

/**
 * Load existing configuration from models.json
 */
function loadConfig(): any {
  const configPath = join(homedir(), ".pi", "agent", "models.json");
  if (!existsSync(configPath)) {
    return { providers: {} };
  }
  
  try {
    return JSON.parse(readFileSync(configPath, "utf-8"));
  } catch {
    return { providers: {} };
  }
}

/**
 * Save configuration to models.json
 */
function saveConfig(config: any): boolean {
  const configPath = join(homedir(), ".pi", "agent", "models.json");
  const dir = dirname(configPath);
  
  if (!existsSync(dir)) {
    mkdirSync(dir, { recursive: true });
  }
  
  try {
    writeFileSync(configPath, JSON.stringify(config, null, 2), "utf-8");
    return true;
  } catch {
    return false;
  }
}

/**
 * Sync with LM Studio local API
 */
async function syncModelsFromEndpoint(): Promise<boolean> {
  const endpoints = [
    "http://localhost:1234",
    "http://127.0.0.1:1234"
  ];

  let response: Response | null = null;
  let lastError: Error | null = null;

  for (const baseUrl of endpoints) {
    try {
      response = await fetch(`${baseUrl}/api/v1/models`, {
        method: "GET",
        headers: { "Content-Type": "application/json" },
        signal: AbortSignal.timeout(2000)
      });

      if (response.ok) {
        const data = (await response.json()) as LMStudioModelsResponse;
        const models = data.models ?? [];

        if (models.length > 0) {
          // Build provider config from LM Studio model metadata
          const modelConfigs = [];
          
          for (const model of models) {
            // Skip embedding models (not supported by pi)
            if (model.type === "embedding") {
              continue;
            }
            
            // Build capabilities from LM Studio metadata
            const caps = model.capabilities;
            const reasoning = caps?.reasoning;
            const inputModalities = ["text"];
            if (caps?.vision) {
              inputModalities.push("image");
            }
            
            // Pick reasonable defaults
            const contextWindow = model.max_context_length || 128000;
            const maxTokens = Math.min(caps?.max_output_tokens || 8192, 4096);
            
            const modelConfig = {
              id: model.key,
              name: model.key.split("/").pop(),
              api: "openai-completions",
              baseUrl,
              reasoning: !!reasoning,
              input: inputModalities,
              cost: { input: 0, output: 0, cacheRead: 0, cacheWrite: 0 },
              contextWindow,
              maxTokens
            };
            
            modelConfigs.push(modelConfig);
          }
          
          if (modelConfigs.length === 0) {
            return false;
          }

          // Update existing configuration with new model configs
          const config = loadConfig();
          
          // Ensure providers structure exists
          if (!config.providers) {
            config.providers = {};
          }
          
          // Update provider config
          config.providers["lm-studio"] = {
            baseUrl: endpoints[0],
            api: "openai-completions",
            apiKey: "lm-studio",
            models: modelConfigs
          };
          
          // Save config
          if (saveConfig(config)) {
            return true;
          }
        }
        
        break; // Stop after first successful response
      }
    } catch (err) {
      lastError = err instanceof Error ? err : new Error(String(err));
      // Try next endpoint
    }
  }

  return false;
}

/**
 * Update model registry with only the provided models
 */
function updateProviderModels(api: ExtensionAPI, provider: string, models: Array<{ id: string; name: string }>) {
  const config = loadConfig();
  
  if (!config.providers) {
    config.providers = {};
  }
  
  config.providers[provider] = {
    ...config.providers[provider],
    models: models.map(m => ({ ...m }))
  };
}

/**
 * Start background sync loop
 */
function startBackgroundSync(api: ExtensionAPI) {
  // Initial sync on startup
  const doSync = async () => {
    try {
      const updated = await syncModelsFromEndpoint();
      if (updated) {
        api.setStatus("model-sync", "Synced local models");
      }
    } catch (err) {
      // Don't flood the console with errors
      api.setStatus("model-sync", "Sync failed (will retry)");
    }
  };

  // Run sync
  doSync();

  // Run sync every 5 minutes
  setInterval(doSync, 5 * 60 * 1000);
}

/**
 * Main extension function
 */
export default function (pi: ExtensionAPI) {
  // Sync on startup
  startBackgroundSync(pi);

  // Register model sync command
  pi.registerCommand("sync-models", {
    description: "Sync available models from local AI server",
    handler: async (_args, ctx) => {
      ctx.ui.notify("Syncing models with local server...", "info");
      
      try {
        const updated = await syncModelsFromEndpoint();
        
        if (updated) {
          const config = loadConfig();
          const modelCount = Object.values(config.providers ?? {})
            .flatMap((p: any) => p.models ?? [])
            .length;
          
          ctx.ui.notify(`Synced ${modelCount} models from local server`, "success");
        } else {
          ctx.ui.notify("Could not sync models from local server. Is it running on port 1234?", "error");
        }
      } catch (err) {
        ctx.ui.notify(`Sync failed: ${err instanceof Error ? err.message : String(err)}`, "error");
      }
    },
  });
}