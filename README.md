# pi-agents-md-generator

A [pi](https://pi.dev) extension that generates [AGENTS.md](https://agents.md) files according to the official specification.

## What is AGENTS.md?

AGENTS.md is a markdown file placed at the root of a repository that gives AI coding agents essential context about the project — how to build it, test it, and follow its conventions. It helps agents work more effectively by providing:

- Build commands and installation steps
- Testing instructions
- Code style guidelines
- Architecture overview
- Project-specific rules

Learn more at [agents.md](https://agents.md).

## Features

- **Automatic project detection**: Analyzes `package.json`, `pyproject.toml`, `Cargo.toml`, `go.mod` and other config files
- **Smart framework detection**: Recognizes Next.js, React, Vue, FastAPI, Django, and more
- **Multi-language support**: TypeScript/JavaScript, Python, Rust, Go
- **Non-destructive**: Warns before overwriting existing AGENTS.md
- **Dry-run mode**: Preview the generated content before writing

## Installation

### Method 1: Install from npm (recommended)

```bash
pi install npm:pi-agents-md-generator
```

Then run `/reload` or restart pi.

### Method 2: Install from git

```bash
pi install git:github.com/yourusername/pi-agents-md-generator
```

### Method 3: Manual installation

1. Copy `agents-md-generator.ts` to your pi extensions directory:
   - Global: `~/.pi/agent/extensions/agents-md-generator.ts`
   - Project-local: `.pi/extensions/agents-md-generator.ts`

2. Restart pi or run `/reload`

## Usage

### Using the slash command

```
/init           # Generate AGENTS.md
/init --dry-run # Preview without writing
/init --force   # Overwrite existing file
```

### Using the tool

The LLM can also call the `generate_agents_md` tool directly:

```json
{
  "dry_run": false,
  "force": false
}
```

### Generated content

The extension analyzes your project and generates an AGENTS.md with sections like:

```markdown
# my-project

Next.js, TypeScript, Tailwind CSS

## Build & Test
- Install: `npm install`
- Dev: `npm run dev`
- Build: `npm run build`
- Test: `npm test`
- Lint: `npm run lint`

## Code Style
- TypeScript strict mode
- Use named exports, not default exports
- Prefer async/await over callbacks

## Architecture
- App Router for routing
- Server Components by default
- Client components only for interactivity

## Agent Rules
- Run tests before committing changes
- Fix any lint or type errors before submitting
- Ask before adding new dependencies
- Keep PRs focused on a single concern
```

## Supported Projects

| Language/Framework | Detection Method |
|-------------------|------------------|
| Node.js/Next.js | `package.json` |
| Node.js/React | `package.json` |
| Python/FastAPI | `pyproject.toml` |
| Python/Django | `pyproject.toml` |
| Rust | `Cargo.toml` |
| Go | `go.mod` |

## Supported Package Managers

- npm
- pnpm
- yarn
- bun
- uv (Python)
- pip
- cargo

## Customization

The generated AGENTS.md is a starting point. After generation, you should:

1. Review the content and customize it for your project
2. Add project-specific rules and conventions
3. Include any security considerations
4. Add gotchas or common pitfalls

See the [agents.md specification](https://agents.md) for best practices.

## Contributing

Contributions are welcome! Please feel free to submit a Pull Request.

## License

MIT
