# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.0.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [1.0.0] - 2026-01-XX

### Added
- Initial release
- Automatic model synchronization from LM Studio
- Capability detection (vision, tools, reasoning)
- `/sync-models` command for manual sync
- Background sync every 5 minutes
- Skips embedding models (not supported by pi)