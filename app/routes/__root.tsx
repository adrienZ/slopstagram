import { i18n } from "../i18n/index.ts";
import { HeadContent, Outlet, Scripts, createRootRoute } from "@tanstack/react-router";
import type { ReactNode } from "react";
import { ThemeProvider } from "../components/theme-provider.tsx";
import "../shadcn/styles.css";
import "../assets/css/base.css";

export function RootDocument({ children }: { children: ReactNode }) {
  return (
    <html lang={i18n.language} suppressHydrationWarning>
      <head>
        <HeadContent />
      </head>
      <body>
        <ThemeProvider>{children}</ThemeProvider>
        <Scripts />
        {import.meta.env.DEV && <script type="module" src="/__devtools/embedded.js" />}
      </body>
    </html>
  );
}

export function rootHead() {
  return {
    links: [{ rel: "icon", type: "image/png", sizes: "32x32", href: "/favicon.png" }],
    meta: [
      { charSet: "utf-8" },
      { name: "viewport", content: "width=device-width, initial-scale=1" },
    ],
  };
}

export const Route = createRootRoute({
  head: rootHead,
  component: Outlet,
  shellComponent: RootDocument,
});
