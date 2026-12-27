import tailwind from "bun-plugin-tailwind";
import { readFile, writeFile, cp, rm } from "node:fs/promises";
import path from "node:path";
import { generateSW } from "workbox-build";
import { pwaHeadHtml } from "./src/pwa-links";

const outdir = path.join(process.cwd(), "dist");
await rm(outdir, { recursive: true, force: true });

const entrypoints = [...new Bun.Glob("src/**/*.html").scanSync()];

const result = await Bun.build({
    entrypoints,
    outdir,
    plugins: [tailwind],
    minify: true,
    target: "browser",
    sourcemap: "linked",
    define: {
        "process.env.NODE_ENV": JSON.stringify("production"),
    },
});

for (const output of result.outputs) {
    console.log(
        ` ${path.relative(process.cwd(), output.path)}  ${(output.size / 1024).toFixed(1)} KB`,
    );
}

// Add static PWA link tags to the built HTML (Bun's HTML loader would try to
// bundle absolute-path links in src/index.html as assets).
const builtIndex = path.join(outdir, "index.html");
const html = await readFile(builtIndex, "utf8");
await writeFile(
    builtIndex,
    html.replace("</head>", `${pwaHeadHtml}\n    </head>`),
);

// Copy PWA assets (manifest and icons) into the built site.
await cp(path.join(process.cwd(), "public"), outdir, { recursive: true });

// Generate a Workbox service worker that precaches the built app shell.
const { count, size, warnings } = await generateSW({
    globDirectory: outdir,
    globPatterns: ["**/*.{html,js,css,wav,png,json}"],
    globIgnores: ["sw.js"],
    modifyURLPrefix: { "": "/" },
    swDest: path.join(outdir, "sw.js"),
    cleanupOutdatedCaches: true,
    clientsClaim: true,
    skipWaiting: true,
    navigateFallback: "/index.html",
    navigateFallbackDenylist: [/^\/api\//],
});

for (const warning of warnings) console.warn(warning);
console.log(
    ` dist/sw.js  precached ${count} files (${(size / 1024).toFixed(1)} KB)`,
);
