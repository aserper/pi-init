/**
 * AGENTS.md Generator Extension for pi
 *
 * Generates an AGENTS.md file according to the spec at https://agents.md
 * by analyzing the project structure and existing configuration files.
 *
 * Usage:
 *   /agents-md - Generate AGENTS.md for the current project
 *   /agents-md --dry-run - Preview without writing
 *   /agents-md --force - Overwrite existing AGENTS.md
 */

import * as fs from "node:fs/promises";
import * as path from "node:path";
import type { ExtensionAPI } from "@mariozechner/pi-coding-agent";
import { Type } from "@sinclair/typebox";

interface ProjectInfo {
  name: string;
  description: string;
  language: string;
  framework: string;
  packageManager: string;
  hasTests: boolean;
  testCommand: string;
  buildCommand: string;
  lintCommand: string;
  devCommand: string;
  installCommand: string;
  dependencies: string[];
}

interface GeneratorOptions {
  dryRun: boolean;
  force: boolean;
}

export default function agentsMdGeneratorExtension(pi: ExtensionAPI) {
  // Register the /init command
  pi.registerCommand("init", {
    description: "Generate AGENTS.md file for the project (use --dry-run to preview, --force to overwrite)",
    longDescription: "Scans the project structure and generates an AGENTS.md file according to the agents.md specification.",
    usage: "/init [--dry-run] [--force]",
    examples: ["/init", "/init --dry-run", "/init --force"],
    handler: async (args, ctx) => {
      const options: GeneratorOptions = {
        dryRun: args.includes("--dry-run"),
        force: args.includes("--force"),
      };

      // Check if AGENTS.md already exists
      const agentsMdPath = path.join(ctx.cwd, "AGENTS.md");
      let exists = false;
      try {
        await fs.access(agentsMdPath);
        exists = true;
      } catch {
        // File doesn't exist
      }

      if (exists && !options.force && !options.dryRun) {
        const overwrite = await ctx.ui.confirm(
          "AGENTS.md exists",
          "An AGENTS.md file already exists. Overwrite it?"
        );
        if (!overwrite) {
          ctx.ui.notify("Generation cancelled", "info");
          return;
        }
      }

      // Analyze project structure
      ctx.ui.setStatus("agents-md", "Analyzing project...");
      const projectInfo = await analyzeProject(ctx.cwd);

      // Generate AGENTS.md content
      const content = generateAgentsMd(projectInfo);

      if (options.dryRun) {
        // Preview in a notification
        ctx.ui.notify("AGENTS.md preview generated (dry run)", "info");
        // Return the content for the LLM to see
        pi.sendMessage({
          customType: "agents-md-preview",
          content: "Here's the preview of the generated AGENTS.md:\n\n```markdown\n" + content + "\n```",
          display: true,
        }, { triggerTurn: false });
      } else {
        // Write the file
        await fs.writeFile(agentsMdPath, content, "utf8");
        ctx.ui.notify(`AGENTS.md generated at ${agentsMdPath}`, "success");
      }

      ctx.ui.setStatus("agents-md", undefined);
    },
  });

  // Register a tool for LLM to use
  pi.registerTool({
    name: "generate_agents_md",
    label: "Generate AGENTS.md",
    description: "Generate an AGENTS.md file according to the agents.md specification by analyzing the project structure",
    promptSnippet: "Generate AGENTS.md file with project build commands, test instructions, and conventions",
    parameters: Type.Object({
      dry_run: Type.Optional(Type.Boolean({ description: "Preview the generated content without writing to file" })),
      force: Type.Optional(Type.Boolean({ description: "Overwrite existing AGENTS.md if it exists" })),
    }),
    async execute(_toolCallId, params, _signal, _onUpdate, ctx) {
      const agentsMdPath = path.join(ctx.cwd, "AGENTS.md");

      // Check if exists
      let exists = false;
      try {
        await fs.access(agentsMdPath);
        exists = true;
      } catch {
        // File doesn't exist
      }

      if (exists && !params.force) {
        return {
          content: [{ type: "text", text: "AGENTS.md already exists. Use force=true to overwrite." }],
          details: { exists: true },
        };
      }

      // Analyze and generate
      const projectInfo = await analyzeProject(ctx.cwd);
      const content = generateAgentsMd(projectInfo);

      if (params.dry_run) {
        return {
          content: [{ type: "text", text: content }],
          details: { dryRun: true, projectInfo },
        };
      }

      await fs.writeFile(agentsMdPath, content, "utf8");

      return {
        content: [{ type: "text", text: `AGENTS.md generated successfully at ${agentsMdPath}` }],
        details: { path: agentsMdPath, projectInfo },
      };
    },
  });

  // Notify on startup that extension is loaded
  pi.on("session_start", async (_event, ctx) => {
    ctx.ui.notify("AGENTS.md Generator extension loaded. Use /init to generate AGENTS.md", "info");
  });
}

async function analyzeProject(cwd: string): Promise<ProjectInfo> {
  const info: ProjectInfo = {
    name: path.basename(cwd),
    description: "",
    language: "",
    framework: "",
    packageManager: "",
    hasTests: false,
    testCommand: "",
    buildCommand: "",
    lintCommand: "",
    devCommand: "",
    installCommand: "",
    dependencies: [],
  };

  // Try to read package.json for Node.js projects
  try {
    const packageJson = JSON.parse(await fs.readFile(path.join(cwd, "package.json"), "utf8"));
    info.name = packageJson.name || info.name;
    info.description = packageJson.description || "";
    info.language = "TypeScript/JavaScript";

    // Detect framework
    const deps = { ...packageJson.dependencies, ...packageJson.devDependencies };
    info.dependencies = Object.keys(deps || {});

    if (deps?.next) info.framework = "Next.js";
    else if (deps?.react) info.framework = "React";
    else if (deps?.vue) info.framework = "Vue";
    else if (deps?.["@angular/core"]) info.framework = "Angular";
    else if (deps?.svelte) info.framework = "Svelte";
    else if (deps?.express) info.framework = "Express";
    else if (deps?.fastify) info.framework = "Fastify";
    else if (deps?.nest) info.framework = "NestJS";

    // Detect package manager
    try {
      await fs.access(path.join(cwd, "pnpm-lock.yaml"));
      info.packageManager = "pnpm";
    } catch {
      try {
        await fs.access(path.join(cwd, "yarn.lock"));
        info.packageManager = "yarn";
      } catch {
        try {
          await fs.access(path.join(cwd, "bun.lockb"));
          info.packageManager = "bun";
        } catch {
          info.packageManager = "npm";
        }
      }
    }

    // Determine commands
    const scripts = packageJson.scripts || {};
    info.hasTests = !!(scripts.test || scripts["test:unit"] || scripts["test:e2e"]);
    info.testCommand = scripts.test || "npm test";
    info.buildCommand = scripts.build || `${info.packageManager} run build`;
    info.lintCommand = scripts.lint || `${info.packageManager} run lint`;
    info.devCommand = scripts.dev || scripts.start || `${info.packageManager} run dev`;
    info.installCommand = `${info.packageManager} install`;
  } catch {
    // Not a Node.js project
  }

  // Try pyproject.toml for Python projects
  if (!info.language) {
    try {
      const pyproject = await fs.readFile(path.join(cwd, "pyproject.toml"), "utf8");
      info.language = "Python";

      // Detect framework
      if (pyproject.includes("fastapi")) info.framework = "FastAPI";
      else if (pyproject.includes("django")) info.framework = "Django";
      else if (pyproject.includes("flask")) info.framework = "Flask";

      // Check for uv
      try {
        await fs.access(path.join(cwd, "uv.lock"));
        info.packageManager = "uv";
      } catch {
        info.packageManager = "pip";
      }

      info.installCommand = info.packageManager === "uv" ? "uv sync" : "pip install -r requirements.txt";
      info.hasTests = pyproject.includes("pytest") || pyproject.includes("unittest");
      info.testCommand = info.packageManager === "uv" ? "uv run pytest" : "pytest";
      info.buildCommand = info.packageManager === "uv" ? "uv build" : "python -m build";
      info.lintCommand = "ruff check .";
      info.devCommand = info.packageManager === "uv" ? "uv run python" : "python";
    } catch {
      // Not a Python project with pyproject.toml
    }
  }

  // Try Cargo.toml for Rust projects
  if (!info.language) {
    try {
      const cargo = await fs.readFile(path.join(cwd, "Cargo.toml"), "utf8");
      info.language = "Rust";
      info.framework = "";
      info.packageManager = "cargo";
      info.installCommand = "cargo build";
      info.hasTests = true;
      info.testCommand = "cargo test";
      info.buildCommand = "cargo build --release";
      info.lintCommand = "cargo clippy";
      info.devCommand = "cargo run";
    } catch {
      // Not a Rust project
    }
  }

  // Try go.mod for Go projects
  if (!info.language) {
    try {
      await fs.access(path.join(cwd, "go.mod"));
      info.language = "Go";
      info.framework = "";
      info.packageManager = "go";
      info.installCommand = "go mod download";
      info.hasTests = true;
      info.testCommand = "go test ./...";
      info.buildCommand = "go build";
      info.lintCommand = "golangci-lint run";
      info.devCommand = "go run .";
    } catch {
      // Not a Go project
    }
  }

  return info;
}

function generateAgentsMd(info: ProjectInfo): string {
  const sections: string[] = [];

  // Title section
  sections.push(`# ${info.name}`);
  if (info.description) {
    sections.push(info.description);
  }
  if (info.framework) {
    sections.push(`\n${info.framework}${info.language ? `, ${info.language}` : ""}`);
  } else if (info.language) {
    sections.push(`\n${info.language} project`);
  }

  // Build & Test section
  sections.push(`\n## Build & Test`);

  if (info.installCommand) {
    sections.push(`- Install: \`${info.installCommand}\``);
  }
  if (info.devCommand) {
    sections.push(`- Dev: \`${info.devCommand}\``);
  }
  if (info.buildCommand) {
    sections.push(`- Build: \`${info.buildCommand}\``);
  }
  if (info.hasTests && info.testCommand) {
    sections.push(`- Test: \`${info.testCommand}\``);
  }
  if (info.lintCommand) {
    sections.push(`- Lint: \`${info.lintCommand}\``);
  }

  // Code Style section
  sections.push(`\n## Code Style`);

  if (info.language === "TypeScript/JavaScript") {
    sections.push("- TypeScript strict mode");
    sections.push("- Use named exports, not default exports");
    sections.push("- Prefer async/await over callbacks");
  } else if (info.language === "Python") {
    sections.push("- Type hints on all function signatures");
    sections.push("- Use async/await for async operations");
    sections.push("- Follow PEP 8 naming conventions");
  } else if (info.language === "Rust") {
    sections.push("- Follow Rust naming conventions");
    sections.push("- Handle errors explicitly with Result/Option");
  } else if (info.language === "Go") {
    sections.push("- Follow Go conventions (gofmt)");
    sections.push("- Explicit error handling");
  }

  // Architecture section (if framework detected)
  if (info.framework) {
    sections.push(`\n## Architecture`);

    if (info.framework === "Next.js") {
      sections.push("- App Router for routing");
      sections.push("- Server Components by default");
      sections.push("- Client components only for interactivity");
    } else if (info.framework === "React") {
      sections.push("- Functional components with hooks");
      sections.push("- Keep components focused and reusable");
    } else if (info.framework === "FastAPI") {
      sections.push("- Route handlers in /app/api/");
      sections.push("- Business logic in services/");
      sections.push("- Pydantic models for request/response");
    } else if (info.framework === "Django") {
      sections.push("- Models in models.py");
      sections.push("- Views in views.py (class-based preferred)");
      sections.push("- Templates in templates/");
    }
  }

  // Agent Rules section
  sections.push(`\n## Agent Rules`);
  sections.push("- Run tests before committing changes");
  sections.push("- Fix any lint or type errors before submitting");
  sections.push("- Ask before adding new dependencies");
  sections.push("- Keep PRs focused on a single concern");

  return sections.join("\n") + "\n";
}
