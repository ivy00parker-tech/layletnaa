import { createFileRoute } from "@tanstack/react-router";
import { LailatnaApp } from "@/components/lailatna-app";
import romance from "@/assets/romance.asset.json";
export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "ليلتنا | قلبين وحكاية واحدة" },
      {
        name: "description",
        content: "مساحتكما الخاصة للحب: اربطا قلبكما، اكتشفا الغرف واصنعا لحظات جميلة مع ليلتنا.",
      },
      { property: "og:title", content: "ليلتنا | قلبين وحكاية واحدة" },
      {
        property: "og:description",
        content: "ليلتنا أحلى لما نكون سوا. مساحة خاصة للشريكين باللغة العربية.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
      { property: "og:image", content: romance.url },
      { name: "twitter:image", content: romance.url },
    ],
  }),
  component: LailatnaApp,
});
