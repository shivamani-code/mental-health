export const articles = [
  {
    slug: "a-grounding-break",
    category: "Stress",
    title: "Take a grounding break",
    summary:
      "A short exercise for when your attention feels pulled in several directions.",
    paragraphs: [
      "Find a spot where you can sit or stand comfortably. Let your feet settle and notice how the floor feels beneath them. You can keep your eyes open and breathe at a pace that feels natural.",
      "Pick something nearby and describe it silently. Notice its shape, its colour, or where the light falls on it. Then take a moment to notice a sound in the room and the feel of whatever supports you.",
      "If your attention drifts, bring it back to one thing you can sense right now. You can stop whenever you like. Consider trying the same exercise on an ordinary day so the steps are familiar when you want them.",
    ],
    source: "World Health Organization · Doing What Matters in Times of Stress",
    url: "https://tdr.who.int/home/our-work/global-engagement/9789240003927",
  },
  {
    slug: "make-room-for-sleep",
    category: "Sleep",
    title: "Make room for sleep",
    summary: "Try one small adjustment to your evening routine.",
    paragraphs: [
      "Choose a wake time that fits most of your week. If your schedule varies, start with the days you can control. Look at what usually happens in the half hour before bed and ask what might help you begin winding down.",
      "Try making one small change for a few days. You might put your phone on charge away from your pillow, dim the lights earlier, or keep the room quieter. Choose something you can repeat without making your evening harder.",
      "If you track sleep, note how rested you feel as well as when you slept. Some nights will feel different even with a similar routine. If sleep problems happen regularly or get in the way of your day, consider speaking with a health professional.",
    ],
    source: "CDC · About Sleep",
    url: "https://www.cdc.gov/sleep/about/",
  },
  {
    slug: "a-check-in-you-can-repeat",
    category: "Reflection",
    title: "A check-in you can repeat",
    summary: "Build a check-in around questions you can answer in a minute.",
    paragraphs: [
      "Try putting a check-in next to a task you do most days. After putting your tea on or taking off your shoes, pause and ask how you feel and what has taken up most of your energy.",
      "If it helps, write a few words about the situation around your answer. A busy shift, a late meal or a conversation can give a rating more context later. Pick notes you would feel comfortable seeing again.",
      "After a few days, look for a detail you can act on. You might find that quiet breaks help on busy afternoons, or that you prefer taking a walk before dinner. Treat any pattern as an invitation to reflect.",
    ],
    source: "World Health Organization · Doing What Matters in Times of Stress",
    url: "https://tdr.who.int/home/our-work/global-engagement/9789240003927",
  },
] as const;

export function readingTime(paragraphs: readonly string[]) {
  return Math.max(1, Math.ceil(paragraphs.join(" ").split(/\s+/).length / 200));
}
