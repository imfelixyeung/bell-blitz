export const pwaLinks = [
    { rel: "manifest", href: "/manifest.json" },
    { rel: "icon", href: "/icons/icon-192.png", type: "image/png" },
    {
        rel: "apple-touch-icon",
        href: "/icons/apple-touch-icon.png",
        sizes: "180x180",
    },
] as const;

export const pwaHeadHtml = pwaLinks
    .map(
        (link) =>
            `        <link ${Object.entries(link)
                .map(([key, value]) => `${key}="${value}"`)
                .join(" ")} />`,
    )
    .join("\n");
