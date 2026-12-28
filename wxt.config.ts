import babel from "@rolldown/plugin-babel";
import stylex from "@stylexjs/unplugin";
import { reactCompilerPreset } from "@vitejs/plugin-react";
import "@wxt-dev/auto-icons";
import { defineConfig } from "wxt";

import path from "path";

export default defineConfig({
  modules: ["@wxt-dev/module-react", "@wxt-dev/auto-icons"],

  // WXT builds Firefox as MV2 unless told otherwise.
  manifestVersion: 3,

  autoIcons: {
    baseIconPath: path.resolve(__dirname, "assets/logo.png"),
    developmentIndicator: false,
    sizes: [16, 32, 48, 96, 128],
  },

  manifest: ({ browser }) => {
    const manifest = {
      name: "__MSG_extensionName__",
      short_name: "Anew",
      description: "__MSG_extensionDescription__",
      default_locale: "en",
      permissions: ["bookmarks", "favicon", "fontSettings", "storage", "geolocation"],
      // Feeds are fetched per site: the page asks for one origin at a time when a feed is added.
      optional_host_permissions: ["https://*/*", "http://*/*"],
      action: {
        default_title: "__MSG_extensionName__",
      },
    };
    if (browser !== "firefox") return manifest;

    return {
      ...manifest,
      // Firefox has no favicon or fontSettings permission.
      permissions: ["bookmarks", "storage", "geolocation"],
      browser_specific_settings: {
        gecko: {
          // Firefox ties synced storage to this id, so it must never change once the add-on is published.
          id: "anew@bolerish.com",
          // The first Firefox that asks users before an add-on sends data.
          strict_min_version: "140.0",
          // Nothing is sent by default. Only the optional weather sends a city or coordinates, after the user agrees.
          data_collection_permissions: { required: ["none"], optional: ["locationInfo"] },
        },
      },
    };
  },

  webExt: {
    startUrls: ["chrome://newtab/"],
  },

  analysis: {
    outputFile: ".analyzer/.rollup-visualizer/stats.html",
  },

  zip: {
    // The Firefox sources zip holds only what a reviewer needs to rebuild the
    // add-on. WXT still drops tests, node_modules, .output and hidden files.
    includeSources: [
      "*.md",
      "package.json",
      "pnpm-lock.yaml",
      "pnpm-workspace.yaml",
      "tsconfig.json",
      "types.d.ts",
      "wxt.config.ts",
      "entrypoints/**",
      "assets/**",
      "public/**",
    ],
  },

  hooks: {
    // WXT 0.21 adds noUncheckedIndexedAccess and verbatimModuleSyntax, which the
    // code does not pass yet. Keep the compiler options WXT 0.20 generated.
    "prepare:tsconfig": (_, { tsconfig }) => {
      tsconfig.compilerOptions = {
        target: "ESNext",
        module: "ESNext",
        moduleResolution: "Bundler",
        noEmit: true,
        esModuleInterop: true,
        forceConsistentCasingInFileNames: true,
        resolveJsonModule: true,
        strict: true,
        skipLibCheck: true,
        paths: tsconfig.compilerOptions.paths,
      };
    },
  },

  vite: () => {
    let devServerOrigin = "";
    return {
      optimizeDeps: {
        exclude: ["@bolerish/tokens"],
        include: ["@base-ui/react/menu", "@base-ui/react/combobox", "@base-ui/react/tooltip"],
      },
      plugins: [
        {
          ...stylex.vite({
            // Match the published UI style keys and cascade layers when composing xstyle.
            dev: false,
            useCSSLayers: true,
            aliases: { "~shared/*": [path.resolve(__dirname, "entrypoints/shared/*")] },
            unstable_moduleResolution: { type: "commonJS", rootDir: __dirname },
          }),
          // WXT reads entrypoint metadata in a temporary Vite server. StyleX
          // polling is only needed by the actual app server, which listens.
          apply: (config) =>
            !config.plugins?.some(
              (plugin) =>
                plugin &&
                typeof plugin === "object" &&
                "name" in plugin &&
                plugin.name === "wxt:remove-entrypoint-main-function",
            ),
        },
        {
          name: "anew:stylex-extension-dev",
          apply: "serve",
          configResolved(config) {
            devServerOrigin = config.server.origin ?? "";
          },
          // Extension pages have a chrome-extension origin, unlike Vite pages.
          transformIndexHtml: {
            order: "post",
            handler(html) {
              if (!devServerOrigin) return html;
              return html.replace(
                /((?:src|href)=")\/(@id\/virtual:stylex:runtime|virtual:stylex.css)(")/g,
                `$1${devServerOrigin}/$2$3`,
              );
            },
          },
          transform(code, id) {
            if (!id.includes("virtual:stylex:runtime")) return;
            return code.replace(
              "const DEV_CSS_PATH = '/virtual:stylex.css';",
              `const DEV_CSS_PATH = ${JSON.stringify(`${devServerOrigin}/virtual:stylex.css`)};`,
            );
          },
        },
        babel({ presets: [reactCompilerPreset()] }),
      ],
      resolve: {
        alias: {
          "~": path.resolve(__dirname, "./"),
          "~newtab": path.resolve(__dirname, "./entrypoints/newtab"),
          "~shared": path.resolve(__dirname, "./entrypoints/shared"),
        },
      },
    };
  },
});
