/**
 * The `init` command of astro-umami and astro-plausible: writes the relay that forwards tracker events.
 *
 * Static Web Apps managed functions must be real files in the repo, and nothing in node_modules is picked up, so
 * the relay is written out as one self-contained file. Re-run the command to update it after a package upgrade.
 *
 * This is source, not a package. tsdown bundles it into both, so neither gets a dependency.
 */
import { access, mkdir, readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { parseArgs } from "node:util";
import { DEFAULT_MAX_BODY_LENGTH, type RelayRule } from "./relay";

export interface RelayCliOptions {
  /** Command name, `astro-umami`. */
  command: string;
  packageName: string;
  /** Service name for messages, `Umami`. */
  service: string;
  defaultUpstream: string;
  /** Folder of the function under --dir, which is the last part of its URL. */
  functionName: string;
  /** Identifier in the template that the config replaces. */
  configPlaceholder: string;
  /** The option that names the sites to relay for. */
  site: {
    /** Flag without dashes. */
    flag: string;
    /** Value in the help text. */
    value: string;
    /** Environment variable to fall back to. */
    env: string;
    /** Key in the relay config. */
    configKey: string;
    /** In a message: "No <label>." */
    label: string;
    help: string;
  };
  /** `import.meta.url` of the package's own module, to find its package.json and templates. */
  moduleUrl: string;
}

const RULE_PATTERN = /^([\w.-]+):([\w.-]+)=(.+)$/s;

export interface CliContext {
  /** Where the built templates live, as a directory URL. Defaults to the package's own dist/templates. */
  templateDir?: URL;
  version?: string;
  now?: Date;
}

export interface ScaffoldFile {
  path: string;
  content: string;
  /** Written only when the file does not exist yet. */
  keepExisting: boolean;
}

/** Parses `<event>:<property>=<regex>` specs into relay rules. Throws on a bad spec or pattern. */
export function parseRules(specs: string[]): Record<string, RelayRule> {
  const events: Record<string, RelayRule> = {};
  for (const spec of specs) {
    const match = RULE_PATTERN.exec(spec);
    if (!match) throw new Error(`--rule must look like <event>:<property>=<regex>, got "${spec}"`);
    const [, event = "", property = "", pattern = ""] = match;
    try {
      new RegExp(pattern);
    } catch (error) {
      throw new Error(`--rule pattern for ${event}:${property} is not a valid regex: ${error}`);
    }
    events[event] = { ...events[event], [property]: pattern };
  }
  return events;
}

async function exists(path: string): Promise<boolean> {
  try {
    await access(path);
    return true;
  } catch {
    return false;
  }
}

/** The options that shape the relay config, next to the package's own site option. */
interface ConfigValues {
  upstream?: string | undefined;
  rule?: string[] | undefined;
  "max-body"?: string | undefined;
}

/** Reads --max-body. Undefined when it is not given, null when it is not a positive whole number. */
function parseMaxBody(raw: string | undefined): number | undefined | null {
  if (raw === undefined) return undefined;
  const value = Number(raw);
  return Number.isInteger(value) && value > 0 ? value : null;
}

/** Writes the files, keeping the ones marked keepExisting that are already there. */
async function writeFiles(files: ScaffoldFile[]): Promise<void> {
  for (const file of files) {
    const present = await exists(file.path);
    if (present && file.keepExisting) {
      process.stdout.write(`kept     ${file.path}\n`);
      continue;
    }
    await mkdir(join(file.path, ".."), { recursive: true });
    await writeFile(file.path, file.content);
    process.stdout.write(`${present ? "updated" : "created"}  ${file.path}\n`);
  }
}

/** The command for one package. */
export function createRelayCli(cli: RelayCliOptions) {
  const site = `--${cli.site.flag} <${cli.site.value}>`;
  const help = `Usage: ${cli.command} init [options]

Writes a relay function that forwards ${cli.service} tracker events from your domain to ${cli.service}.

Options:
  --target <name>      Hosting target. "swa" (Azure Static Web Apps managed functions) is the only one today.
  ${site.padEnd(20)} ${cli.site.help} (or ${cli.site.env}). Repeat it for several sites.
  --upstream <url>     ${cli.service} host, default ${cli.defaultUpstream}. Self-hosted: https://${cli.service.toLowerCase()}.example.com
  --dir <path>         API folder, default "api"
  --rule <spec>        Validate a custom event: <event>:<property>=<regex>. Repeatable. Events with a rule are
                       forwarded only with the listed properties, each matching its pattern.
  --max-body <bytes>   Reject bodies larger than this, default ${DEFAULT_MAX_BODY_LENGTH}
  --dry-run            Print the files instead of writing them
  -h, --help           Show this help

Writes <dir>/${cli.functionName}/index.mjs and <dir>/${cli.functionName}/function.json every time, and <dir>/host.json and <dir>/package.json
when they are missing. Deploy with api_location set to <dir>.
`;

  /** The files `init --target swa` produces for a relay config. */
  function swaFiles(
    template: string,
    config: object,
    dir: string,
    context: Required<Pick<CliContext, "version" | "now">>,
  ): ScaffoldFile[] {
    if (!template.includes(cli.configPlaceholder))
      throw new Error("The relay template is missing its config placeholder.");
    const banner = [
      `// Written by ${cli.command} init (${cli.packageName} ${context.version}) on ${context.now.toISOString().slice(0, 10)}.`,
      `// Forwards ${cli.service} tracker events to ${cli.service} so the tracker runs first party and is not dropped by ad blockers.`,
      "// Do not edit: re-run the command to change the config or pick up a new package version.",
      "",
    ].join("\n");
    const code = template
      .replace(/^\/\/# sourceMappingURL=.*$/m, "")
      // A replacement function, so `$` sequences in the patterns are inserted as is.
      .replaceAll(cli.configPlaceholder, () => JSON.stringify(config, null, 2))
      .trimEnd();

    const functionJson = {
      scriptFile: "index.mjs",
      entryPoint: "default",
      bindings: [
        { authLevel: "anonymous", type: "httpTrigger", direction: "in", name: "req", methods: ["post"] },
        { type: "http", direction: "out", name: "res" },
      ],
    };
    const packageJson = {
      name: "site-api",
      private: true,
      description: "Static Web Apps managed functions. No dependencies on purpose, so the deploy skips the API build.",
    };

    return [
      { path: join(dir, cli.functionName, "index.mjs"), content: `${banner}${code}\n`, keepExisting: false },
      {
        path: join(dir, cli.functionName, "function.json"),
        content: `${JSON.stringify(functionJson, null, 2)}\n`,
        keepExisting: false,
      },
      { path: join(dir, "host.json"), content: '{\n  "version": "2.0"\n}\n', keepExisting: true },
      { path: join(dir, "package.json"), content: `${JSON.stringify(packageJson, null, 2)}\n`, keepExisting: true },
    ];
  }

  async function packageVersion(): Promise<string> {
    try {
      const pkg = JSON.parse(await readFile(new URL("../package.json", cli.moduleUrl), "utf8"));
      return typeof pkg.version === "string" ? pkg.version : "unknown";
    } catch {
      return "unknown";
    }
  }

  /** Builds the relay config from the options, or returns the message to fail with. */
  function relayConfig(
    values: ConfigValues & Record<string, unknown>,
    env: Record<string, string | undefined>,
  ): object | string {
    const { flag, env: variable, configKey, label } = cli.site;
    const sites = (values[flag] as string[] | undefined) ?? (env[variable] ? [env[variable]] : []);
    if (sites.length === 0) return `No ${label}. Pass --${flag} or set ${variable}.`;

    const maxBodyLength = parseMaxBody(values["max-body"]);
    if (maxBodyLength === null) return `--max-body must be a positive whole number, got "${values["max-body"]}".`;

    let events: Record<string, RelayRule>;
    try {
      events = parseRules(values.rule ?? []);
    } catch (error) {
      return error instanceof Error ? error.message : String(error);
    }

    return {
      [configKey]: sites.length === 1 ? sites[0] : sites,
      ...(values.upstream ? { upstream: values.upstream } : {}),
      ...(maxBodyLength ? { maxBodyLength } : {}),
      ...(Object.keys(events).length > 0 ? { events } : {}),
    };
  }

  async function main(
    argv: string[],
    env: Record<string, string | undefined>,
    context: CliContext = {},
  ): Promise<number> {
    const { values, positionals } = parseArgs({
      args: argv,
      allowPositionals: true,
      options: {
        target: { type: "string" },
        [cli.site.flag]: { type: "string", multiple: true },
        upstream: { type: "string" },
        dir: { type: "string" },
        rule: { type: "string", multiple: true },
        "max-body": { type: "string" },
        "dry-run": { type: "boolean" },
        help: { type: "boolean", short: "h" },
      },
    });

    if (values.help || positionals.length === 0) {
      process.stdout.write(help);
      return values.help ? 0 : 1;
    }
    if (positionals[0] !== "init") return fail(`Unknown command "${positionals[0]}". Only "init" exists.`);

    const target = values.target ?? "swa";
    if (target !== "swa") return fail(`Unknown target "${target}". Only "swa" exists.`);

    const config = relayConfig(values, env);
    if (typeof config === "string") return fail(config);

    const templateDir = context.templateDir ?? new URL("./templates/", cli.moduleUrl);
    const template = await readFile(new URL("swa.mjs", templateDir), "utf8");
    const files = swaFiles(template, config, values.dir ?? "api", {
      version: context.version ?? (await packageVersion()),
      now: context.now ?? new Date(),
    });

    if (values["dry-run"]) {
      for (const file of files) process.stdout.write(`--- ${file.path}\n${file.content}\n`);
      return 0;
    }
    await writeFiles(files);
    return 0;
  }

  function fail(message: string): number {
    process.stderr.write(`${cli.command}: ${message}\n`);
    return 1;
  }

  return { main, swaFiles, fail };
}
