export type SupportGuide = { title: string; content: string; questions: string[] }

const SITE = "https://theloi.io.vn"

const SECTION_VI: Record<string, string> = {
  services: "Dịch vụ",
  projects: "Dự án",
  products: "Sản phẩm",
  "open-source": "Mã nguồn mở",
  "case-studies": "Case Studies",
  labs: "Labs",
  tools: "Công cụ",
  about: "Giới thiệu",
  contact: "Liên hệ",
  dev: "Không gian DevOS",
  cv: "Hồ sơ CV",
}

const SECTION_EN: Record<string, string> = {
  services: "Services",
  projects: "Projects",
  products: "Products",
  "open-source": "Open Source",
  "case-studies": "Case Studies",
  labs: "Labs",
  tools: "Tools",
  about: "About",
  contact: "Contact",
  dev: "DevOS Workspace",
  cv: "CV",
}

const PRESET_VI: Record<string, string> = {
  "bạn cung cấp dịch vụ gì?":
    "### Dịch vụ tại TheLoi Studio\n\n- Thiết kế website và phần mềm theo yêu cầu.\n- Tự động hóa quy trình & Bot (Telegram / Zalo).\n- Phát triển Chrome Extension (MV3), tích hợp trợ lý AI & MCP Server.\n- Triển khai VPS, Docker & bảo trì hệ thống.\n\nXem chi tiết tại [Trang Dịch vụ](" + SITE + "/services/).",
  "xem dự án nổi bật":
    "### Sản phẩm & Dự án tiêu biểu\n\nHệ sinh thái hiện có **TempMail Pro**, **Origin uBlock Pro**, **HeyZalo**, **AutoZalo**, **ServerOps MCP**, **Shopee Statistics** và **TheLoi DevTools**.\n\nKhám phá đầy đủ tại [Danh mục Dự án](" + SITE + "/projects/) hoặc [Sản phẩm](" + SITE + "/products/).",
  "tôi muốn trao đổi nhu cầu phần mềm":
    "### Trao đổi yêu cầu\n\nBạn có thể gửi mô tả mục tiêu, thời gian mong muốn và kênh liên hệ tại [Trang Liên hệ](" + SITE + "/contact/). Chi phí và tiến độ được thống nhất rõ ràng sau khi làm rõ phạm vi.",
  "có những công cụ nào?":
    "### Công cụ trực tuyến\n\nBộ **TheLoi DevTools** cung cấp hơn 17 tiện ích xử lý chuỗi, 2FA, OCR, kiểm tra IP và dữ liệu trực tiếp trên trình duyệt tại [Công cụ trực tuyến](" + SITE + "/tools/).",
}

const PRESET_EN: Record<string, string> = {
  "what services do you offer?":
    "### Services at TheLoi Studio\n\n- Custom Websites & Product Landing Pages.\n- Business Software & Custom Applications.\n- Workflow Automation & Messaging Bots.\n- Chrome Extensions (MV3), AI & MCP Server Integrations.\n- Linux VPS, Docker Deployment & Maintenance.\n\nExplore details on [Services](" + SITE + "/services/).",
  "show featured projects":
    "### Featured Products & Projects\n\nNotable public projects include **TempMail Pro**, **Origin uBlock Pro**, **HeyZalo**, **AutoZalo**, **ServerOps MCP**, **Shopee Statistics**, and **TheLoi DevTools**.\n\nBrowse everything at [Projects](" + SITE + "/projects/) or [Products](" + SITE + "/products/).",
  "how can i contact nguyen the loi?":
    "### Contact TheLoi\n\nShare your goals, timeline, and preferred channel via the [Contact Page](" + SITE + "/contact/) to discuss scope and collaboration.",
  "what online tools are available?":
    "### Online Developer Tools\n\n**TheLoi DevTools** offers 17+ browser utilities including 2FA TOTP, text encoding, OCR, and IP lookup at [Tools](" + SITE + "/tools/).",
}

export function getSupportGuide(path: string, lang: "vi" | "en" = "vi"): SupportGuide {
  const section = path.split("/").filter(Boolean)[0] || ""
  if (lang === "en") {
    const title = SECTION_EN[section] || "TheLoi Studio"
    return {
      title,
      content:
        "### Hello! 🦫\n\nI'm **Capybara Assistant** at TheLoi Studio. You are viewing **" +
        title +
        "**. Ask me about products, services, tools, or how to get in touch.",
      questions:
        section === "tools"
          ? ["What online tools are available?", "What services do you offer?", "Show featured projects"]
          : ["What services do you offer?", "Show featured projects", "How can I contact Nguyen The Loi?"],
    }
  }
  const title = SECTION_VI[section] || "TheLoi Studio"
  return {
    title,
    content:
      "### Xin chào! 🦫\n\nMình là **Capybara Assistant**, trợ lý của **TheLoi Studio**. Bạn đang xem **" +
      title +
      "**. Hãy hỏi mình về sản phẩm, dự án, dịch vụ, công cụ hoặc cách liên hệ nhé.",
    questions:
      section === "tools"
        ? ["Có những công cụ nào?", "Bạn cung cấp dịch vụ gì?", "Xem dự án nổi bật"]
        : ["Bạn cung cấp dịch vụ gì?", "Xem dự án nổi bật", "Tôi muốn trao đổi nhu cầu phần mềm"],
  }
}

export function getPresetSupportAnswer(text: string, _guide: SupportGuide, lang: "vi" | "en" = "vi"): string | null {
  const norm = text.trim().toLocaleLowerCase(lang === "en" ? "en" : "vi")
  const table = lang === "en" ? PRESET_EN : PRESET_VI
  return table[norm] || null
}
