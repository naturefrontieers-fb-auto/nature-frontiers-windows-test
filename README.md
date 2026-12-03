# Nature Frontiers Windows Test Harness

This repository is a **public, isolated test harness**. It is not the production publisher and is not connected to the original repository's credentials, workflows, branches, or PRs.

## Safety boundaries

- The workflow uses only GitHub-hosted `windows-latest` runners.
- Workflow permissions are read-only (`contents: read`).
- No repository secrets, Facebook credentials, Google credentials, Drive access, webhooks, or publishing steps are used.
- No production deployment or publishing is performed.
- The runner is ephemeral; test dependencies and temporary files are not installed on your PC.
- The original repository and PR #21 are not modified by this harness.

## What this first stage verifies

On Windows, GitHub Actions runs the Node.js fixture tests for the unpacked-artifact verifier and checks the verifier/runtime scripts for syntax errors.

The structural verifier checks a real unpacked Electron artifact when one is supplied. The portable-Python verifier executes the packaged Python, pip, and Edge-TTS runtime when one is supplied.

**Important limitation:** this initial isolated harness does not yet contain the full desktop application source, its dependency lockfile, or its packaging configuration. Therefore it does not build the Electron application or prove Windows packaging/runtime acceptance. Those files must be reviewed and deliberately added in a later, minimal source bundle before a build job can be enabled. A green harness run is not Windows packaging acceptance.

## Run the artifact checks against an existing unpacked Windows build

From a Windows shell with Node.js installed:

```powershell
node scripts/renderer-evaluation/verify-windows-artifact.cjs <path-to-release/win-unpacked>
node scripts/renderer-evaluation/verify-windows-portable-python.cjs <path-to-release/win-unpacked>
```

The portable runtime check executes binaries from the supplied artifact. Only run it against an artifact you trust.
