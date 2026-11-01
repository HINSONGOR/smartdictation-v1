import type { KnowledgeInput } from "@/types";

/** P6 maths: circumference and the perimeter of part circles (half, ¼, ¾). All numbers checked in tests. */
const TOPIC = "圓周 — 部分圓形的周界";

const note = (title: string, body: string): KnowledgeInput => ({ kind: "note", subjectId: "math", topic: TOPIC, title, body });
const example = (title: string, body: string, answer: string): KnowledgeInput => ({ kind: "example", subjectId: "math", topic: TOPIC, title, body, answer });
const card = (title: string, answer: string): KnowledgeInput => ({ kind: "qa", subjectId: "math", topic: TOPIC, title, body: "", answer });

export const CIRCLE_PERIMETER_PACK: KnowledgeInput[] = [
  note(
    "部分圓形的周界公式",
    [
      "【基本公式】",
      "• 圓周 = π × 直徑",
      "• 圓周 = 2 × π × 半徑",
      "• 直徑 = 半徑 × 2",
      "• π 取 3.14 或 22/7，按題目指示",
      "",
      "【核心概念】周界 = 曲線部分 + 直線部分（最常漏的是直線部分）",
      "",
      "【周界公式】",
      "• 整個圓：π × 直徑",
      "• 半圓：π × 直徑 ÷ 2 + 直徑",
      "• ¼ 圓：π × 直徑 ÷ 4 + 半徑 + 半徑",
      "• ¾ 圓：π × 直徑 × ¾ + 半徑 + 半徑",
      "",
      "【注意事項】",
      "• 圓周用直徑計；題目給半徑，先 × 2，或用 2 × π × 半徑。",
      "• 部分圓形一定要加直線部分：半圓加 1 條直徑；¼ 圓、¾ 圓加 2 條半徑。",
      "• 用 22/7 時，半徑或直徑通常是 7 的倍數（7、14、21、42），先約簡再計。",
      "• 看清楚題目 π 取 3.14 還是 22/7。",
    ].join("\n"),
  ),
  example(
    "第37題：半圓的周界",
    "一個半圓的直徑是 10 cm，求它的周界。（分別用 π = 3.14 和 π = 22/7 計算）",
    [
      "1. 弧長 = π × 10 ÷ 2",
      "2. 周界 = 弧長 + 直徑 10 cm",
      "",
      "π = 3.14：3.14 × 10 ÷ 2 + 10 = 15.7 + 10 = 25.7 cm",
      "π = 22/7：22/7 × 10 ÷ 2 + 10 = 15 5/7 + 10 = 25 5/7 cm",
      "",
      "⚠️ 別忘記加直徑那條直邊。",
    ].join("\n"),
  ),
  example(
    "第38題：¾ 圓的周界",
    "一個 ¾ 圓的半徑是 21 cm（圖中兩條直邊各 21 cm），求它的周界。（分別用 π = 22/7 和 π = 3.14 計算）",
    [
      "直徑 = 21 × 2 = 42 cm",
      "1. 弧長 = π × 42 × ¾",
      "2. 周界 = 弧長 + 21 + 21",
      "",
      "π = 22/7：22/7 × 42 × ¾ + 42 = 99 + 42 = 141 cm",
      "π = 3.14：3.14 × 42 × ¾ + 42 = 98.91 + 42 = 140.91 cm",
      "",
      "⚠️ 常見錯誤：答 54 cm（33 + 21）✗",
      "• 33 = 22/7 × 21 ÷ 2：用了半徑 21（應該用直徑 42），又當成半圓 ÷ 2（應該 × ¾），所以弧長只計了正確答案 99 cm 的三分之一。",
      "• 圖中有兩條 21 cm 的直邊，只加了一條。",
    ].join("\n"),
  ),
  example(
    "例題：整個圓的圓周",
    "一個圓的半徑是 7 cm，求它的圓周。（π 取 22/7）",
    "直徑 = 7 × 2 = 14 cm\n圓周 = 22/7 × 14 = 44 cm",
  ),
  card("半圓的周界點計？", "π × 直徑 ÷ 2 + 直徑（記得加直徑那條直邊）"),
  card("¼ 圓的周界點計？", "π × 直徑 ÷ 4 + 半徑 + 半徑"),
  card("¾ 圓的周界點計？", "π × 直徑 × ¾ + 半徑 + 半徑"),
  card("題目只給半徑，計圓周要點做？", "先 × 2 變直徑，再 × π；或者直接用 2 × π × 半徑"),
];
