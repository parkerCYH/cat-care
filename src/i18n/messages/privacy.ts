export const PRIVACY_EMAIL = "parker.cheng.dev@gmail.com";
const EFFECTIVE_DATE = "2027-01-02";

const zh = {
  privacy: {
    title: "隱私權政策",
    back: "返回",
    consentPrefix: "登入代表你同意",
    effectiveDate: `生效日期：${EFFECTIVE_DATE}`,
    contactHeading: "負責人與聯絡信箱",
    contact: "負責人：Parker Cheng。有任何問題或要求，請寫信到：",
    sections: [
      {
        heading: "存了什麼",
        items: [
          "Google 帳號的名字、Email、大頭貼網址。",
          "登入紀錄，包括 IP 和瀏覽器資訊。",
          "貓的名字、出生日期、備註，和排便、餵食、體重、點滴、嘔吐、驗血數值，以及就醫紀錄。",
          "AI 聊天內容和健康建議。",
          "AI 使用次數：哪個使用者、哪一天、用了哪一種 AI 功能，用來算每天的次數。",
          "登入經由 Parker 的帳號服務，那裡也存你的帳號與登入紀錄（包括 IP）。刪除帳號時一起刪。",
        ],
      },
      {
        heading: "不存什麼",
        items: ["驗血報告的照片只送去辨識，cat-care 不存照片。"],
      },
      {
        heading: "誰看得到",
        items: [
          "同一隻貓的照護者看得到彼此的名字、Email 和這隻貓的紀錄。",
          "Parker 維護系統時看得到資料庫。",
        ],
      },
      {
        heading: "放在哪裡",
        items: [
          "cat-care 的資料庫是 Neon，在美國東部。",
          "程式跑在 Vercel。",
          "系統出錯時，錯誤紀錄送到 Sentry。",
        ],
      },
      {
        heading: "AI 功能",
        items: [
          "用 AI 功能時，資料會經過 Vercel AI Gateway 送給 Google 的 Gemini。不用 AI 功能就不會送。",
          "驗血拍照辨識：送照片。",
          "健康建議：只送你選到的驗血數值。",
          "聊天：送這隻貓的名字、出生日期、備註、就醫紀錄以外的全部紀錄和對話內容。",
        ],
      },
      {
        heading: "刪除貓",
        items: [
          "刪除後會從清單消失，資料還留在資料庫。不小心刪掉時可以寫信請 Parker 救回來。",
          "想完全刪掉也是寫信。",
        ],
      },
      {
        heading: "刪除帳號",
        items: ["寫信要求，30 天內完成。"],
      },
      {
        heading: "訪客版",
        items: ["紀錄只存在這個瀏覽器，不會送到伺服器。"],
      },
      {
        heading: "瀏覽器裡存的東西",
        items: [
          "登入用的 cookie。",
          "語言設定。",
          "登入過、剛登出的記號。",
          "目前選的貓。",
          "上次用的體重量法。",
          "登入後要回到哪一頁。",
          "貓清單。",
          "離線用的網站檔案。",
          "訪客版另外有紀錄本身。",
        ],
      },
      {
        heading: "政策有改時",
        items: ["更新這一頁和日期。"],
      },
    ],
  },
};

const en: typeof zh = {
  privacy: {
    title: "Privacy Policy",
    back: "Back",
    consentPrefix: "By signing in you agree to the ",
    effectiveDate: `Effective date: ${EFFECTIVE_DATE}`,
    contactHeading: "Who is responsible and how to reach us",
    contact: "Parker Cheng is responsible for this service. For any question or request, write to:",
    sections: [
      {
        heading: "What we store",
        items: [
          "The name, email and profile picture address of your Google account.",
          "Sign-in records, including IP address and browser information.",
          "Your cat's name, birthdate and notes, plus bowel movement, feeding, weight, fluid injection, vomiting and bloodwork values, and vet visit records.",
          "AI chat messages and health advice.",
          "AI usage counts: which user used which AI feature on which day, to enforce the daily limit.",
          "Sign-in goes through Parker's account service, which also stores your account and sign-in records (including IP address). They are deleted when your account is deleted.",
        ],
      },
      {
        heading: "What we do not store",
        items: ["Photos of bloodwork reports are only sent for recognition. cat-care does not keep the photos."],
      },
      {
        heading: "Who can see it",
        items: [
          "Caregivers of the same cat can see each other's name, email and that cat's records.",
          "Parker can see the database while maintaining the system.",
        ],
      },
      {
        heading: "Where it is kept",
        items: [
          "The cat-care database is on Neon, in the eastern United States.",
          "The app runs on Vercel.",
          "When something goes wrong, error reports are sent to Sentry.",
        ],
      },
      {
        heading: "AI features",
        items: [
          "When you use an AI feature, data goes through Vercel AI Gateway to Google's Gemini. Nothing is sent if you do not use AI features.",
          "Bloodwork photo recognition: the photo is sent.",
          "Health advice: only the bloodwork values you select are sent.",
          "Chat: the cat's name, birthdate, notes, all of its records except vet visits, and the conversation are sent.",
        ],
      },
      {
        heading: "Deleting a cat",
        items: [
          "A deleted cat disappears from your list, but its data stays in the database. If you deleted it by mistake, write to Parker to get it back.",
          "To erase it completely, write to us as well.",
        ],
      },
      {
        heading: "Deleting your account",
        items: ["Ask by email. It is done within 30 days."],
      },
      {
        heading: "Demo mode",
        items: ["Records stay in this browser only and are not sent to the server."],
      },
      {
        heading: "What is kept in your browser",
        items: [
          "The sign-in cookie.",
          "Your language setting.",
          "A marker that you have signed in or just signed out.",
          "The cat you currently have selected.",
          "The weighing method you used last.",
          "The page to return to after signing in.",
          "Your cat list.",
          "Website files for offline use.",
          "In demo mode, also the records themselves.",
        ],
      },
      {
        heading: "When this policy changes",
        items: ["We update this page and the date."],
      },
    ],
  },
};

export const privacy = { zh, en };
