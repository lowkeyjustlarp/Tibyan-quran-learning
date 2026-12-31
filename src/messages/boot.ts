import type { LazyLang } from "@/lib/languages";

/** The few texts needed before a downloaded language is available: loading screens and the fatal error page. */
export const BOOT_TEXT: Record<LazyLang, { loadLoading: string; loadOpening: string; error: [string, string, string, string, string] }> = {
  ru: { loadLoading: "Загрузка…", loadOpening: "Открываем TIBYAN…", error: ["Что-то пошло не так", "Ваши учебные данные в безопасности. Попробуйте ещё раз или вернитесь на главную.", "Повторить", "Главная", "TIBYAN — Что-то пошло не так"] },
  de: { loadLoading: "Wird geladen…", loadOpening: "TIBYAN wird geöffnet…", error: ["Etwas ist schiefgelaufen", "Deine Lerndaten sind sicher. Versuche es erneut oder geh zurück zu deiner Übersicht.", "Erneut versuchen", "Startseite", "TIBYAN — Etwas ist schiefgelaufen"] },
  nl: { loadLoading: "Laden…", loadOpening: "TIBYAN wordt geopend…", error: ["Er is iets misgegaan", "Je leergegevens zijn veilig. Probeer het opnieuw of ga terug naar je dashboard.", "Opnieuw proberen", "Home", "TIBYAN — Er is iets misgegaan"] },
  pt: { loadLoading: "Carregando…", loadOpening: "Abrindo o TIBYAN…", error: ["Algo deu errado", "Seus dados de aprendizado estão seguros. Tente de novo ou volte ao seu painel.", "Tentar de novo", "Início", "TIBYAN — Algo deu errado"] },
  bs: { loadLoading: "Učitavanje…", loadOpening: "Otvaranje TIBYAN-a…", error: ["Nešto nije u redu", "Vaši podaci o učenju su sigurni. Pokušajte ponovo ili se vratite na početnu ploču.", "Pokušaj ponovo", "Početna", "TIBYAN — Nešto nije u redu"] },
  sw: { loadLoading: "Inapakia…", loadOpening: "TIBYAN inafunguliwa…", error: ["Hitilafu imetokea", "Data yako ya kujifunza iko salama. Jaribu tena, au rudi kwenye dashibodi yako.", "Jaribu tena", "Mwanzo", "TIBYAN — Hitilafu imetokea"] },
  fa: { loadLoading: "در حال بارگذاری…", loadOpening: "در حال باز کردن TIBYAN…", error: ["مشکلی پیش آمد", "داده‌های یادگیری شما محفوظ است. دوباره امتحان کنید یا به داشبورد برگردید.", "تلاش دوباره", "خانه", "TIBYAN — مشکلی پیش آمد"] },
  hi: { loadLoading: "लोड हो रहा है…", loadOpening: "TIBYAN खुल रहा है…", error: ["कुछ गड़बड़ हो गई", "आपका सीखने का डेटा सुरक्षित है। फिर कोशिश करें, या अपने डैशबोर्ड पर लौटें।", "फिर कोशिश करें", "होम", "TIBYAN — कुछ गड़बड़ हो गई"] },
  bn: { loadLoading: "লোড হচ্ছে…", loadOpening: "TIBYAN খোলা হচ্ছে…", error: ["কিছু একটা সমস্যা হয়েছে", "আপনার শেখার ডেটা নিরাপদ আছে। আবার চেষ্টা করুন, অথবা ড্যাশবোর্ডে ফিরে যান।", "আবার চেষ্টা করুন", "হোম", "TIBYAN — কিছু একটা সমস্যা হয়েছে"] },
  zh: { loadLoading: "正在加载…", loadOpening: "正在打开 TIBYAN…", error: ["出了点问题", "你的学习数据是安全的。请重试，或返回首页。", "重试", "主页", "TIBYAN — 出了点问题"] },
  ja: { loadLoading: "読み込み中…", loadOpening: "TIBYANを開いています…", error: ["問題が発生しました", "学習データは無事です。もう一度試すか、ダッシュボードに戻ってください。", "もう一度試す", "ホーム", "TIBYAN — 問題が発生しました"] },
  ko: { loadLoading: "불러오는 중…", loadOpening: "TIBYAN을 여는 중…", error: ["문제가 발생했어요", "학습 데이터는 안전해요. 다시 시도하거나 대시보드로 돌아가세요.", "다시 시도", "홈", "TIBYAN — 문제가 발생했어요"] },
};
