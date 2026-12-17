# Pi LM Studio Sync

Automatic model synchronization from LM Studio to pi with full capabilities metadata.

## What it does

- Fetches available models from LM Studio's metadata API (`/api/v1/models`)
- Extracts capabilities (vision, tools, reasoning) from LM Studio's metadata
- Registers the provider in pi's model registry
- Automatically updates `~/.pi/agent/models.json`
- Runs on pi startup and provides `/sync-models` command for manual sync

## Installation

### From git (recommended)

```bash
pi install git:github.com/yourusername/pi-lmstudio-sync
```

### From local directory

```bash
pi install /path/to/pi-lmstudio-sync
```

### Try without installing

```bash
pi -e /path/to/pi-lmstudio-sync
```

## Usage

### Automatic

The extension syncs on startup automatically. Models are registered with pi.

### Manual

```
/sync-models
```

## Requirements

- LM Studio running with local server enabled on port 1234
- Models loaded in LM Studio

## How it works

LM Studio's API at `http://localhost:1234/api/v1/models` returns rich metadata:

```json
{
  "type": "llm",
  "key": "qwen/qwen4-35b-a3b",
  "capabilities": {
    "vision": true,
    "trained_for_tool_use": true,
    "reasoning": {
      "allowed_options": ["off", "low", "high", "xhigh", "on"],
      "default": "high"
    }
  },
  "max_context_length": 1048576
}
```

The extension maps this to pi's model registry:

```json
{
  "id": "qwen/qwen4-35b-a3b",
  "name": "qwen4-35b-a3b",
  "api": "openai-completions",
  "baseUrl": "http://localhost:1234/v1",
  "reasoning": true,
  "input": ["text", "image"],
  "cost": { "input": 0, "output": 0, "cacheRead": 0, "cacheWrite": 0 },
  "contextWindow": 1048576,
  "maxTokens": 4096
}
```

## Configuration

The extension uses these defaults:
- **Endpoint**: `http://localhost:1234` (LM Studio default)
- **Provider key**: `lm-studio`
- **API**: `openai-completions`
- **API Key**: `lm-studio` (dummy key, LM Studio ignores it)

## Features

- ✅ Automatic model discovery from LM Studio
- ✅ Capability detection (vision, tools, reasoning)
- ✅ Filters out embedding models (not supported by pi)
- ✅ Proper context window and max token configuration
- ✅ Manual sync command for on-demand refresh

## Troubleshooting

**"Could not connect to LM Studio"**
- Check that LM Studio is running
- Verify the local server is enabled in LM Studio settings
- Test: `curl http://localhost:1234/api/v1/models`

**Models not appearing**
- Run `/reload` in pi to reload the extension
- Check that models.json was updated: `cat ~/.pi/agent/models.json`
- Verify LM Studio has models loaded

## Publishing

To publish this package:

1. **Git repository** (simplest):
   ```bash
   git init
   git add .
   git commit -m "Initial release"
   git remote add origin https://github.com/yourusername/pi-lmstudio-sync
   git push -u origin main
   ```

2. **npm** (more formal):
   ```bash
   npm publish
   ```

3. **Pi package gallery**:
   Add `"pi-package"` to keywords in package.json (already done)

## License

MIT

## Version

1.0.0