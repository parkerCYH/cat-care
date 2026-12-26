const zh = {
  login: {
    googleSignIn: "使用 Google 登入",
    accessDenied: "你取消了 Google 登入",
    unknownError: "登入失敗,請重新登入",
    unreachable: "連不上登入服務,請稍後再試",
    signInAgain: "重新登入",
    signingIn: "登入中…",
    serverUnreachable: "連不上伺服器,請稍後再試",
  },
  appReady: {
    checkingSession: "驗證登入中…",
    loadingCats: "載入貓咪資料中…",
  },
};

const en: typeof zh = {
  login: {
    googleSignIn: "Sign in with Google",
    accessDenied: "You cancelled Google sign-in",
    unknownError: "Sign-in failed. Please sign in again.",
    unreachable: "Cannot reach the sign-in service. Please try again later.",
    signInAgain: "Sign in again",
    signingIn: "Signing in…",
    serverUnreachable: "Cannot reach the server. Please try again later.",
  },
  appReady: {
    checkingSession: "Checking your sign-in…",
    loadingCats: "Loading your cats…",
  },
};

export const auth = { zh, en };
