export const GUEST_QUESTION_IDS = ['water', 'stool', 'weight'] as const;

export type GuestQuestionId = (typeof GUEST_QUESTION_IDS)[number];

type Bilingual = { zh: string; en: string };

export const guestChatText: {
  pick: Bilingual;
  questions: Record<GuestQuestionId, { question: Bilingual; answer: Bilingual }>;
} = {
  pick: { zh: '點一個問題看示範回覆', en: 'Tap a question to see a sample reply' },
  questions: {
    water: {
      question: { zh: '怎麼讓貓咪多喝水？', en: 'How can I get my cat to drink more water?' },
      answer: {
        zh: '可以多放幾個水碗，位置遠離貓砂盆與飯碗；改用寬口的碗或流動飲水機；餐食裡加一部分濕食。若喝水量突然大幅增加或減少，請帶去看獸醫。',
        en: 'Put out several water bowls away from the litter box and food, try a wide bowl or a water fountain, and add some wet food to meals. If drinking suddenly rises or drops a lot, see a vet.',
      },
    },
    stool: {
      question: { zh: '貓咪軟便要注意什麼？', en: 'What should I watch for if my cat has soft stool?' },
      answer: {
        zh: '記下次數、形狀與最近是否換過食物。持續超過兩天、出現血絲、嘔吐或沒有精神時，請儘快就醫。',
        en: 'Note how often it happens, what it looks like and whether the food changed recently. See a vet soon if it lasts more than two days, has blood, or comes with vomiting or low energy.',
      },
    },
    weight: {
      question: { zh: '多久量一次體重比較好？', en: 'How often should I weigh my cat?' },
      answer: {
        zh: '成貓每兩到四週量一次，固定在餵食前用同一台秤。老年貓或有慢性病的貓建議每週量；一個月內掉超過百分之五就要就醫檢查。',
        en: 'Weigh adult cats every two to four weeks, before a meal and on the same scale. Weigh senior or chronically ill cats weekly, and see a vet if they lose more than five percent in a month.',
      },
    },
  },
};
