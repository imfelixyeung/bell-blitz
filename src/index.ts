import { serve } from "bun";
import path from "node:path";
import index from "./index.html";

// `bun dev` passes --hot. Deploy with `bun start`.
const isDevelopment =
    process.env.NODE_ENV !== "production" &&
    process.execArgv.some((flag) => flag === "--hot" || flag === "--watch");

const publicDir = path.join(import.meta.dir, "../public");

const server = serve({
    routes: {
        // Serve index.html for all unmatched routes.
        "/*": index,

        "/manifest.json": () =>
            new Response(Bun.file(path.join(publicDir, "manifest.json"))),

        "/icons/:name": (req) => {
            const name = req.params.name;
            if (!/^[a-z0-9-]+\.png$/i.test(name)) {
                return new Response("Not Found", { status: 404 });
            }
            const file = Bun.file(path.join(publicDir, "icons", name));
            if (!file.exists()) {
                return new Response("Not Found", { status: 404 });
            }
            return new Response(file);
        },

        "/api/hello": {
            GET() {
                return Response.json({
                    message: "Hello, world!",
                    method: "GET",
                });
            },
            PUT() {
                return Response.json({
                    message: "Hello, world!",
                    method: "PUT",
                });
            },
        },

        "/api/hello/:name": (req) => {
            const name = req.params.name;
            return Response.json({
                message: `Hello, ${name}!`,
            });
        },
    },

    development: isDevelopment && {
        // Enable browser hot reloading in development
        hmr: true,

        // Echo console logs from the browser to the server
        console: true,
    },
});

console.log(`🚀 Server running at ${server.url}`);
