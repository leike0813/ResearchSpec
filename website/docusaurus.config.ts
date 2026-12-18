import { themes as prismThemes } from "prism-react-renderer";
import type { Config } from "@docusaurus/types";
import type * as Preset from "@docusaurus/preset-classic";
import { cliSidebar } from "./sidebars.cli";

const config: Config = {
  title: "ResearchSpec",
  tagline: "Agent-neutral workflow framework for academic research, writing, peer review, and IP workflows",
  favicon: "img/logo.svg",

  url: "https://leike0813.github.io",
  baseUrl: "/ResearchSpec/",

  organizationName: "leike0813",
  projectName: "ResearchSpec",

  onBrokenLinks: "throw",
  markdown: {
    hooks: { onBrokenMarkdownLinks: "throw" },
  },

  i18n: {
    defaultLocale: "en",
    locales: ["en", "zh-Hans"],
    localeConfigs: {
      en: {
        label: "English",
        htmlLang: "en",
      },
      "zh-Hans": {
        label: "简体中文",
        htmlLang: "zh-Hans",
      },
    },
  },

  presets: [
    [
      "classic",
      {
        docs: {
          sidebarPath: "./sidebars.ts",
          routeBasePath: "/",
        },
        blog: false,
        theme: {
          customCss: "./src/css/custom.css",
        },
      } satisfies Preset.Options,
    ],
  ],

  themeConfig: {
    navbar: {
      title: "ResearchSpec",
      logo: {
        alt: "ResearchSpec",
        src: "img/logo.svg",
      },
      items: [
        {
          type: "docSidebar",
          sidebarId: "docs",
          position: "left",
          label: "Documentation",
        },
        {
          to: "/installation",
          label: "Installation",
          position: "left",
        },
        {
          to: "/quick-start",
          label: "Quick Start",
          position: "left",
        },
        {
          to: "/cli",
          label: "CLI",
          position: "left",
        },
        {
          type: "localeDropdown",
          position: "right",
        },
        {
          href: "https://github.com/leike0813/ResearchSpec",
          label: "GitHub",
          position: "right",
        },
      ],
    },
    footer: {
      style: "dark",
      links: [
        {
          title: "Getting Started",
          items: [
            {
              label: "Introduction",
              to: "/",
            },
            {
              label: "Installation",
              to: "/installation",
            },
            {
              label: "Quick Start",
              to: "/quick-start",
            },
          ],
        },
        {
          title: "Documentation",
          items: [
            {
              label: "Workflow Guide",
              to: "/guides/workflow",
            },
            {
              label: "CLI Reference",
              to: "/cli",
            },
            {
              label: "FAQ",
              to: "/faq",
            },
          ],
        },
        {
          title: "Community",
          items: [
            {
              label: "GitHub",
              href: "https://github.com/leike0813/ResearchSpec",
            },
          ],
        },
      ],
      copyright: `Copyright © ${new Date().getFullYear()} ResearchSpec contributors. Built with Docusaurus.`,
    },
    prism: {
      theme: prismThemes.github,
      darkTheme: prismThemes.dracula,
    },
  } satisfies Preset.ThemeConfig,
};

export default config;
