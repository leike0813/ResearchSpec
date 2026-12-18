import type { SidebarsConfig } from "@docusaurus/plugin-content-docs";
import { cliSidebar } from "./sidebars.cli";

const sidebars: SidebarsConfig = {
  docs: [
    "index",
    "installation",
    "quick-start",
    {
      type: "category",
      label: "Guides",
      items: [
        "guides/workflow",
        "guides/skills",
        "guides/procedure-discovery",
        "guides/plugins",
        "guides/literature",
        "guides/review-workspace",
        "guides/patents-and-ip",
        "guides/selector-protocol",
      ],
    },
    {
      type: "category",
      label: "CLI Reference",
      link: { type: "doc", id: "cli/index" },
      items: cliSidebar,
    },
    {
      type: "category",
      label: "Reference",
      items: [
        "reference/user-model",
        "reference/glossary",
      ],
    },
    "faq",
  ],
};

export default sidebars;
