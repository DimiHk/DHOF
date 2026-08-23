import { defineConfig, globalIgnores } from "eslint/config"
import nextVitals from "eslint-config-next/core-web-vitals"
import nextTs from "eslint-config-next/typescript"

// ---------------------------------------------------------------------------
// Architecture boundaries — mechanical enforcement of AGENTS.md.
//
//   app/ ──▶ widgets/ ──▶ features/ ──▶ market-data/ ──▶ lib/ + config/
//                                   ──▶ server/       ──▶ lib/ + config/
//
// READ THIS BEFORE EDITING. Flat config merges `files`-scoped blocks, but it
// does NOT merge rule *options*: if two blocks both set
// `no-restricted-imports`, the later one REPLACES the earlier one's patterns
// and they are silently dropped for every file matching both. Each block
// below therefore restates the COMPLETE set of patterns that applies to it,
// composed from the constants in this section. Adding a block means copying
// the shared patterns into it too.
//
// Canary after any edit — this must list the features groups AND the
// market-data internals groups. If it prints only one set, a block was
// overwritten:
//
//   npx eslint --print-config src/features/flow/hooks/use-flow.ts
// ---------------------------------------------------------------------------

// `dir("server")` → ["@/server", "@/server/**"]. Both forms are needed:
// "@/server/**" does not match the bare specifier "@/server".
const dir = (name) => [`@/${name}`, `@/${name}/**`]

const restrict = (...patterns) => ["error", { patterns }]

// `@/features/*/*` permits the barrel `@/features/foo` but rejects
// `@/features/foo/bar` at ANY depth: `group` uses gitignore semantics, where
// `*` never crosses a `/` and a matched directory carries its whole subtree.
const sealedFeatures = {
  group: ["@/features/*/*"],
  message:
    "Features are sealed. Import via `@/features/<name>` only — the barrel " +
    "is the entire public API. Need something deeper? Export it from that " +
    "feature's index.ts.",
}

const marketDataInternals = {
  group: [...dir("market-data/store"), ...dir("market-data/transport")],
  message:
    "store/ and transport/ are internal to market-data. Subscribe through " +
    "`@/market-data/hooks/use-<thing>` or the `@/market-data` barrel — the " +
    "hooks are the only public surface.",
}

const anyFeature = {
  group: dir("features"),
  message:
    "Features never import each other. A feature imports its own files " +
    "relatively; shared logic is hoisted to lib/, market-data/, or server/.",
}

const compositionRoot = {
  group: [...dir("widgets"), ...dir("app")],
  message:
    "widgets/ and app/ sit above you in the dependency graph — they import " +
    "you, never the reverse. Export a widget definition from your index.ts " +
    "and let widgets/registry.ts pick it up.",
}

const upstreamLayers = {
  group: [...dir("features"), ...dir("widgets"), ...dir("app")],
  message:
    "Infrastructure does not know about features. The dependency runs the " +
    "other way: features/ imports market-data/ and server/. Hoist the shared " +
    "logic down, or take it as a parameter.",
}

const nonLeafLayers = {
  group: [
    ...dir("features"),
    ...dir("server"),
    ...dir("market-data"),
    ...dir("widgets"),
    ...dir("app"),
    ...dir("components"),
    ...dir("hooks"),
  ],
  message:
    "lib/ and config/ are leaf layers — everything imports them, they import " +
    "nothing back. Take the value as a parameter instead.",
}

const reactInPurePlane = {
  group: ["react", "react/**", "react-dom", "react-dom/**"],
  message:
    "lib/ is the pure plane: deterministic, framework-agnostic, no React. " +
    "React-aware code belongs in market-data/hooks/, a feature, or a widget.",
}

const runtimeInPurePlane = {
  group: ["next", "next/**", "server-only", "client-only"],
  message:
    "lib/ must give identical results on the server and in the browser. " +
    "Anything that pins it to one runtime belongs in server/ or config/.",
}

const libFromConfig = {
  group: dir("lib"),
  message:
    "config/ is the deepest leaf: lib/ imports config/, never the reverse. " +
    "Keeping it one-way is what prevents a config/lib import cycle.",
}

const quantFromApp = {
  group: dir("lib/quant"),
  message:
    "app/ composes, it does not calculate. Render a widget or call a " +
    "feature's public API (`@/features/<name>`) and let the feature own the " +
    "maths.",
}

// Climbing out of the feature root by relative path. `../**` and `../../**`
// are matched with allowRelativePaths, so `../constants` inside
// features/x/model/ still passes while `../../other-feature` does not.
const featureEscape = (up) => ({
  group: [`${up}**`],
  message:
    "This climbs out of the feature root. Features never import each other " +
    "— hoist shared logic to lib/, market-data/, or server/, or reach a leaf " +
    "layer by alias (`@/lib/...`).",
})

// `no-restricted-imports` does not visit ImportExpression, so `next/dynamic`
// widget loading — `dynamic(() => import("@/features/x/widgets/y"))` — slips
// straight past it. These selectors close that hole.
const dynamicSealedFeatures = {
  selector: "ImportExpression > Literal[value=/^@\\/features\\/[^\\/]+\\//]",
  message:
    "Features are sealed, dynamic imports included. Lazy-load the barrel: " +
    'dynamic(() => import("@/features/<name>")).',
}

const dynamicMarketDataInternals = {
  selector:
    "ImportExpression > " +
    "Literal[value=/^@\\/market-data\\/(store|transport)(\\/|$)/]",
  message:
    "store/ and transport/ are internal to market-data, dynamic imports " +
    "included. Subscribe through `@/market-data/hooks/use-<thing>`.",
}

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,

  // -- Repo-wide baseline. Applies to every layer that has no block below,
  // -- and is restated by every layer that does.
  {
    name: "dhof/boundaries/baseline",
    files: ["**/*.{ts,tsx}"],
    rules: {
      "no-restricted-imports": restrict(sealedFeatures, marketDataInternals),
      "no-restricted-syntax": [
        "error",
        dynamicSealedFeatures,
        dynamicMarketDataInternals,
      ],
    },
  },

  // -- lib/ — the pure plane, a leaf. May import config/ and externals only.
  {
    name: "dhof/boundaries/lib",
    files: ["src/lib/**/*.{ts,tsx}"],
    rules: {
      "no-restricted-imports": restrict(
        nonLeafLayers,
        reactInPurePlane,
        runtimeInPurePlane
      ),
    },
  },

  // -- config/ — the deepest leaf. Imports nothing internal at all.
  {
    name: "dhof/boundaries/config",
    files: ["src/config/**/*.{ts,tsx}"],
    rules: {
      "no-restricted-imports": restrict(nonLeafLayers, libFromConfig),
    },
  },

  // -- market-data/ — the hot plane. Owns store/ and transport/, so it is the
  // -- one layer that does NOT carry the internals ban.
  {
    name: "dhof/boundaries/market-data",
    files: ["src/market-data/**/*.{ts,tsx}"],
    rules: {
      "no-restricted-imports": restrict(sealedFeatures, upstreamLayers),
      "no-restricted-syntax": ["error", dynamicSealedFeatures],
    },
  },

  // -- server/ — infrastructure. Never knows about features.
  {
    name: "dhof/boundaries/server",
    files: ["src/server/**/*.{ts,tsx}"],
    rules: {
      "no-restricted-imports": restrict(
        sealedFeatures,
        marketDataInternals,
        upstreamLayers
      ),
    },
  },

  // -- features/ — vertical slices. No lateral imports, in any spelling.
  {
    name: "dhof/boundaries/features",
    files: ["src/features/**/*.{ts,tsx}"],
    rules: {
      "no-restricted-imports": restrict(
        anyFeature,
        compositionRoot,
        marketDataInternals
      ),
    },
  },

  // -- The alias ban above cannot see `../other-feature`. These three blocks
  // -- ban exactly the relative prefix that escapes the feature root at each
  // -- nesting depth. Each restates the full features/ set — see the note at
  // -- the top of this file.
  {
    name: "dhof/boundaries/features-escape-depth-1",
    files: ["src/features/*/*.{ts,tsx}"],
    rules: {
      "no-restricted-imports": restrict(
        anyFeature,
        compositionRoot,
        marketDataInternals,
        featureEscape("../")
      ),
    },
  },
  {
    name: "dhof/boundaries/features-escape-depth-2",
    files: ["src/features/*/*/*.{ts,tsx}"],
    rules: {
      "no-restricted-imports": restrict(
        anyFeature,
        compositionRoot,
        marketDataInternals,
        featureEscape("../../")
      ),
    },
  },
  {
    name: "dhof/boundaries/features-escape-depth-3",
    files: ["src/features/*/*/*/*.{ts,tsx}"],
    rules: {
      "no-restricted-imports": restrict(
        anyFeature,
        compositionRoot,
        marketDataInternals,
        featureEscape("../../../")
      ),
    },
  },

  // -- app/ — routing only. Composes widgets; never computes Greeks.
  {
    name: "dhof/boundaries/app",
    files: ["src/app/**/*.{ts,tsx}"],
    rules: {
      "no-restricted-imports": restrict(
        sealedFeatures,
        marketDataInternals,
        quantFromApp
      ),
    },
  },

  // -- components/ui/ is CLI-owned (`npx shadcn add`) and must never fail
  // -- lint on a boundary rule it did not choose. Turn the rules off rather
  // -- than ignoring the directory — the a11y, react-hooks and @next/next
  // -- rules still have real work to do in generated code.
  // -- MUST STAY LAST: an `off` here is only effective after every block that
  // -- switches these rules on.
  {
    name: "dhof/boundaries/shadcn-exempt",
    files: ["src/components/ui/**"],
    rules: {
      "no-restricted-imports": "off",
      "no-restricted-syntax": "off",
    },
  },

  // Override default ignores of eslint-config-next.
  globalIgnores([
    // Default ignores of eslint-config-next:
    ".next/**",
    "out/**",
    "build/**",
    "next-env.d.ts",
  ]),
])

export default eslintConfig
