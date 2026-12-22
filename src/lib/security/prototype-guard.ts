const DANGEROUS_KEYS = new Set(["__proto__", "constructor", "prototype"]);

const DANGEROUS_EXEC_ARGV_PREFIXES = [
  "--eval",
  "-e",
  "--print",
  "-p",
  "--require",
  "-r",
  "--import",
  "--loader",
  "--experimental-loader",
  "--inspect",
  "--inspect-brk",
  "--inspect-port",
  "--env-file",
];

export interface HardenedWorkerOptions {
  filename?: string;
  execArgv?: string[];
  argv?: string[];
  env?: Record<string, string>;
  resourceLimits?: {
    maxOldGenerationSizeMb?: number;
    maxYoungGenerationSizeMb?: number;
    codeRangeSizeMb?: number;
    stackSizeMb?: number;
  };
}

export function isUnsafeObjectKey(key: string): boolean {
  return DANGEROUS_KEYS.has(key);
}

export function isPlainObject(value: unknown): value is Record<string, unknown> {
  if (typeof value !== "object" || value === null || Array.isArray(value)) {
    return false;
  }
  const proto = Object.getPrototypeOf(value);
  return proto === Object.prototype || proto === null;
}

/**
 * Recursively strips `__proto__`, `constructor`, and `prototype` keys using
 * own-property enumeration only, returning plain data safe against prototype pollution.
 */
export function stripDangerousKeys<T>(value: T): T {
  if (Array.isArray(value)) {
    return value.map((item) => stripDangerousKeys(item)) as unknown as T;
  }

  if (typeof value !== "object" || value === null) {
    return value;
  }

  if (
    value instanceof Date ||
    value instanceof RegExp ||
    ArrayBuffer.isView(value) ||
    value instanceof Map ||
    value instanceof Set
  ) {
    return value;
  }

  const out: Record<string, unknown> = {};
  for (const key of Object.keys(value)) {
    if (isUnsafeObjectKey(key)) continue;
    if (!Object.hasOwn(value, key)) continue;
    const desc = Object.getOwnPropertyDescriptor(value, key);
    if (!desc || !desc.enumerable) continue;
    out[key] = stripDangerousKeys(desc.value);
  }
  return out as T;
}

/**
 * Parses untrusted JSON payloads while discarding prototype-polluting keys
 * during parsing rather than allowing `__proto__` assignments downstream.
 */
export function safeJsonParse<T = unknown>(rawJson: string): T {
  const parsed = JSON.parse(rawJson, (key, val) => {
    if (isUnsafeObjectKey(key)) return undefined;
    return val;
  });
  return stripDangerousKeys(parsed) as T;
}

/**
 * Reads an own enumerable property from an object only if the key is safe and
 * present directly on the target (never resolved via Object.prototype).
 */
export function safePickOwnProperty(
  obj: unknown,
  key: string
): unknown {
  if (typeof obj !== "object" || obj === null) return undefined;
  if (isUnsafeObjectKey(key)) return undefined;
  if (!Object.hasOwn(obj, key)) return undefined;
  return (obj as Record<string, unknown>)[key];
}

function readOwnPropertyStrict(
  obj: Record<string, unknown>,
  key: string
): unknown {
  if (!Object.hasOwn(obj, key)) return undefined;
  return Object.getOwnPropertyDescriptor(obj, key)?.value;
}

/**
 * Hardens worker-pool / thread configuration objects against Tinypool CWE-1321
 * style prototype pollution gadgets (`filename`, `execArgv`, `env`, `argv`,
 * `resourceLimits`) and blocks arbitrary external overrides.
 */
export function sanitizeWorkerOptions(
  rawOptions: unknown,
  options?: {
    allowedFilenames?: readonly string[];
    allowCustomEnv?: boolean;
  }
): HardenedWorkerOptions {
  if (!rawOptions || typeof rawOptions !== "object" || Array.isArray(rawOptions)) {
    return Object.create(null) as HardenedWorkerOptions;
  }

  const record = rawOptions as Record<string, unknown>;
  const safe: HardenedWorkerOptions = Object.create(null) as HardenedWorkerOptions;

  const rawFilename = readOwnPropertyStrict(record, "filename");
  if (typeof rawFilename === "string" && rawFilename.trim()) {
    const cleanFile = rawFilename.trim();
    if (options?.allowedFilenames && !options.allowedFilenames.includes(cleanFile)) {
      throw new Error("Unauthorized worker filename.");
    }
    safe.filename = cleanFile;
  }

  const rawExecArgv = readOwnPropertyStrict(record, "execArgv");
  if (Array.isArray(rawExecArgv)) {
    const cleanFlags: string[] = [];
    for (const item of rawExecArgv) {
      if (typeof item !== "string") continue;
      const trimmed = item.trim();
      const lower = trimmed.toLowerCase();
      if (
        DANGEROUS_EXEC_ARGV_PREFIXES.some(
          (prefix) => lower === prefix || lower.startsWith(`${prefix}=`)
        )
      ) {
        throw new Error(`Blocked unsafe worker execArgv flag: ${trimmed}`);
      }
      cleanFlags.push(trimmed);
    }
    safe.execArgv = cleanFlags;
  }

  const rawArgv = readOwnPropertyStrict(record, "argv");
  if (Array.isArray(rawArgv)) {
    safe.argv = rawArgv
      .filter((item): item is string => typeof item === "string")
      .map((s) => s.slice(0, 512));
  }

  const rawEnv = readOwnPropertyStrict(record, "env");
  if (isPlainObject(rawEnv)) {
    if (!options?.allowCustomEnv) {
      throw new Error("Unauthorized worker env configuration.");
    }
    const cleanEnv = Object.create(null) as Record<string, string>;
    for (const envKey of Object.keys(rawEnv)) {
      if (isUnsafeObjectKey(envKey)) continue;
      if (envKey.toUpperCase() === "NODE_OPTIONS") {
        throw new Error("Blocked NODE_OPTIONS in worker env configuration.");
      }
      const envVal = readOwnPropertyStrict(rawEnv, envKey);
      if (typeof envVal === "string") {
        cleanEnv[envKey] = envVal;
      }
    }
    safe.env = cleanEnv;
  }

  const rawLimits = readOwnPropertyStrict(record, "resourceLimits");
  if (isPlainObject(rawLimits)) {
    const limits: NonNullable<HardenedWorkerOptions["resourceLimits"]> =
      Object.create(null) as NonNullable<HardenedWorkerOptions["resourceLimits"]>;
    const allowedLimitKeys = [
      "maxOldGenerationSizeMb",
      "maxYoungGenerationSizeMb",
      "codeRangeSizeMb",
      "stackSizeMb",
    ] as const;

    for (const k of allowedLimitKeys) {
      const val = readOwnPropertyStrict(rawLimits, k);
      if (typeof val === "number" && Number.isFinite(val) && val > 0 && val <= 4096) {
        limits[k] = val;
      }
    }
    safe.resourceLimits = limits;
  }

  return safe;
}
