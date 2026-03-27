export type Language = 'en' | 'fr' | 'ar';

export interface Translations {
  common: {
    all: string;
    add: string;
    edit: string;
    delete: string;
    cancel: string;
    save: string;
    search: string;
    loading: string;
    error: string;
    success: string;
    sessions: string;
    techniques: string;
    minutes: string;
    hours: string;
    days: string;
    details: string;
    less: string;
    more: string;
  };
  tabs: {
    dashboard: string;
    training: string;
    vault: string;
    strategy: string;
    coach: string;
    profile: string;
  };
  dashboard: {
    welcomeBack: string;
    subRatio: string;
    matTime: string;
    avgIntensity: string;
    trainingConsistency: string;
    gameMap: string;
    lastSession: string;
    duration: string;
    intensity: string;
    subs: string;
    currentRank: string;
    belt: string;
    stripe: string;
    stripes: string;
    techniquesLogged: string;
    outOf10: string;
    last30Days: string;
    given: string;
    caught: string;
    minutesTotal: string;
  };
  training: {
    trainingLog: string;
    sessionsThisWeek: string;
    rollingSummary: string;
    subsGiven: string;
    ratio: string;
    noSessionsYet: string;
    logFirstSession: string;
    gi: string;
    noGi: string;
  };
  vault: {
    technicalVault: string;
    techniquesSaved: string;
    searchTechniques: string;
    favorites: string;
    guard: string;
    passing: string;
    submissions: string;
    takedowns: string;
    escapes: string;
    sweeps: string;
    noResults: string;
    vaultEmpty: string;
    tryDifferentSearch: string;
    addTechniquesFromYoutube: string;
    beginner: string;
    intermediate: string;
    pro: string;
    level: string;
    editTechnique: string;
  };
  mindmap: {
    strategyMaps: string;
    buildGamePlan: string;
    newStrategy: string;
    noStrategiesYet: string;
    createFirstStrategy: string;
    connections: string;
    addTechnique: string;
    tapFirstNode: string;
    tapSecondNode: string;
    noTechniquesInVault: string;
    removeNode: string;
    removeConnection: string;
    deleteStrategy: string;
    confirmDeleteStrategy: string;
    strategyName: string;
    descriptionOptional: string;
    createStrategy: string;
    tapToAddTechniques: string;
    alreadyAdded: string;
    added: string;
    nodeSelectedAddLinked: string;
    addTechniquesFirst: string;
    goToVault: string;
  };
  coach: {
    aiBlackBelt: string;
    yourPersonalCoach: string;
    askYourCoach: string;
    getExpertAdvice: string;
    tryAsking: string;
    takeKnowledgeQuiz: string;
    askAnything: string;
    thinking: string;
    apiNote: string;
  };
  profile: {
    profile: string;
    currentRank: string;
    stripes: string;
    daysTraining: string;
    totalSubs: string;
    hoursTrained: string;
    notifications: string;
    darkMode: string;
    privacy: string;
    helpSupport: string;
    signOut: string;
    language: string;
    selectLanguage: string;
    on: string;
    always: string;
  };
  quiz: {
    knowledgeQuiz: string;
    testYourKnowledge: string;
    question: string;
    of: string;
    next: string;
    finish: string;
    quizComplete: string;
    yourScore: string;
    tryAgain: string;
    backToCoach: string;
  };
  addSession: {
    addSession: string;
    sessionType: string;
    duration: string;
    intensity: string;
    partners: string;
    addPartner: string;
    submissions: string;
    given: string;
    caught: string;
    notes: string;
    optionalNotes: string;
    logSession: string;
    selectDate: string;
    day: string;
    month: string;
    year: string;
    editSession: string;
    updateSession: string;
  };
  addTechnique: {
    addTechnique: string;
    techniqueName: string;
    category: string;
    resourceUrl: string;
    youtubeOrInstagram: string;
    notes: string;
    optionalNotes: string;
    saveTechnique: string;
  };
  suggestedQuestions: string[];
}

export const translations: Record<Language, Translations> = {
  en: {
    common: {
      all: 'All',
      add: 'Add',
      edit: 'Edit',
      delete: 'Delete',
      cancel: 'Cancel',
      save: 'Save',
      search: 'Search',
      loading: 'Loading...',
      error: 'Error',
      success: 'Success',
      sessions: 'sessions',
      techniques: 'techniques',
      minutes: 'minutes',
      hours: 'hours',
      days: 'days',
      details: 'Details',
      less: 'Less',
      more: 'More',
    },
    tabs: {
      dashboard: 'Dashboard',
      training: 'Training',
      vault: 'Vault',
      strategy: 'Strategy',
      coach: 'AI Coach',
      profile: 'Profile',
    },
    dashboard: {
      welcomeBack: 'Welcome back,',
      subRatio: 'Sub Ratio',
      matTime: 'Mat Time',
      avgIntensity: 'Avg Intensity',
      trainingConsistency: 'Training Consistency',
      gameMap: 'Game Map',
      lastSession: 'Last Session',
      duration: 'Duration',
      intensity: 'Intensity',
      subs: 'Subs',
      currentRank: 'Current Rank',
      belt: 'Belt',
      stripe: 'stripe',
      stripes: 'stripes',
      techniquesLogged: 'techniques logged',
      outOf10: 'Out of 10',
      last30Days: 'Last 30 days',
      given: 'given',
      caught: 'caught',
      minutesTotal: 'minutes total',
    },
    training: {
      trainingLog: 'Training Log',
      sessionsThisWeek: 'sessions this week',
      rollingSummary: 'Rolling Summary',
      subsGiven: 'Subs Given',
      ratio: 'Ratio',
      noSessionsYet: 'No sessions yet',
      logFirstSession: 'Log your first training session to start tracking your progress',
      gi: 'Gi',
      noGi: 'No-Gi',
    },
    vault: {
      technicalVault: 'Technical Vault',
      techniquesSaved: 'techniques saved',
      searchTechniques: 'Search techniques...',
      favorites: 'Favorites',
      guard: 'Guard',
      passing: 'Passing',
      submissions: 'Subs',
      takedowns: 'Takedowns',
      escapes: 'Escapes',
      sweeps: 'Sweeps',
      noResults: 'No results found',
      vaultEmpty: 'Your vault is empty',
      tryDifferentSearch: 'Try a different search term',
      addTechniquesFromYoutube: 'Add techniques from YouTube or Instagram to build your library',
      beginner: 'Beginner',
      intermediate: 'Intermediate',
      pro: 'Pro',
      level: 'Level',
      editTechnique: 'Edit Technique',
    },
    mindmap: {
      strategyMaps: 'Strategy Maps',
      buildGamePlan: 'Build your game plan',
      newStrategy: 'New Strategy',
      noStrategiesYet: 'No Strategies Yet',
      createFirstStrategy: 'Create your first strategy map to visualize your BJJ game plan',
      connections: 'connections',
      addTechnique: 'Add Technique',
      tapFirstNode: 'Tap first node to start connection',
      tapSecondNode: 'Tap second node to connect',
      noTechniquesInVault: 'No techniques in your vault yet. Add some first!',
      removeNode: 'Remove this technique from the strategy?',
      removeConnection: 'Remove this connection?',
      deleteStrategy: 'Delete Strategy',
      confirmDeleteStrategy: 'Are you sure you want to delete this strategy?',
      strategyName: 'Strategy name',
      descriptionOptional: 'Description (optional)',
      createStrategy: 'Create Strategy',
      tapToAddTechniques: 'Tap + to add techniques from your vault',
      alreadyAdded: 'This technique is already in your strategy map',
      added: 'Added',
      nodeSelectedAddLinked: 'Node selected — tap + to add linked technique',
      addTechniquesFirst: 'Add techniques to your vault first, then you can use them here.',
      goToVault: 'Go to Vault',
    },
    coach: {
      aiBlackBelt: 'AI Black Belt',
      yourPersonalCoach: 'Your personal coach',
      askYourCoach: 'Ask Your Coach',
      getExpertAdvice: 'Get expert BJJ advice on techniques, strategies, training, and competition preparation.',
      tryAsking: 'Try asking:',
      takeKnowledgeQuiz: 'Take Knowledge Quiz',
      askAnything: 'Ask your coach anything...',
      thinking: 'Thinking...',
      apiNote: 'AI-powered coaching (API-ready for OpenAI/Gemini)',
    },
    profile: {
      profile: 'Profile',
      currentRank: 'Current Rank',
      stripes: 'Stripes',
      daysTraining: 'Days Training',
      totalSubs: 'Total Subs',
      hoursTrained: 'Hours Trained',
      notifications: 'Notifications',
      darkMode: 'Dark Mode',
      privacy: 'Privacy',
      helpSupport: 'Help & Support',
      signOut: 'Sign Out',
      language: 'Language',
      selectLanguage: 'Select Language',
      on: 'On',
      always: 'Always',
    },
    quiz: {
      knowledgeQuiz: 'Knowledge Quiz',
      testYourKnowledge: 'Test your BJJ knowledge',
      question: 'Question',
      of: 'of',
      next: 'Next',
      finish: 'Finish',
      quizComplete: 'Quiz Complete!',
      yourScore: 'Your Score',
      tryAgain: 'Try Again',
      backToCoach: 'Back to Coach',
    },
    addSession: {
      addSession: 'Add Session',
      sessionType: 'Session Type',
      duration: 'Duration',
      intensity: 'Intensity',
      partners: 'Training Partners',
      addPartner: 'Add partner',
      submissions: 'Submissions',
      given: 'Given',
      caught: 'Caught',
      notes: 'Notes',
      optionalNotes: 'Optional session notes...',
      logSession: 'Log Session',
      selectDate: 'Select Date',
      day: 'Day',
      month: 'Month',
      year: 'Year',
      editSession: 'Edit Session',
      updateSession: 'Update Session',
    },
    addTechnique: {
      addTechnique: 'Add Technique',
      techniqueName: 'Technique Name',
      category: 'Category',
      resourceUrl: 'Resource URL',
      youtubeOrInstagram: 'YouTube or Instagram link',
      notes: 'Notes',
      optionalNotes: 'Optional notes about this technique...',
      saveTechnique: 'Save Technique',
    },
    suggestedQuestions: [
      "How can I improve my guard retention?",
      "Best submission chain from closed guard?",
      "Tips for competition preparation?",
      "How to break grips effectively?",
    ],
  },
  fr: {
    common: {
      all: 'Tout',
      add: 'Ajouter',
      edit: 'Modifier',
      delete: 'Supprimer',
      cancel: 'Annuler',
      save: 'Enregistrer',
      search: 'Rechercher',
      loading: 'Chargement...',
      error: 'Erreur',
      success: 'Succès',
      sessions: 'séances',
      techniques: 'techniques',
      minutes: 'minutes',
      hours: 'heures',
      days: 'jours',
      details: 'Détails',
      less: 'Moins',
      more: 'Plus',
    },
    tabs: {
      dashboard: 'Tableau de bord',
      training: 'Entraînement',
      vault: 'Coffre',
      strategy: 'Stratégie',
      coach: 'Coach IA',
      profile: 'Profil',
    },
    dashboard: {
      welcomeBack: 'Bon retour,',
      subRatio: 'Ratio Soum.',
      matTime: 'Temps au Sol',
      avgIntensity: 'Intensité Moy.',
      trainingConsistency: 'Régularité d\'Entraînement',
      gameMap: 'Carte du Jeu',
      lastSession: 'Dernière Séance',
      duration: 'Durée',
      intensity: 'Intensité',
      subs: 'Soum.',
      currentRank: 'Grade Actuel',
      belt: 'Ceinture',
      stripe: 'barrette',
      stripes: 'barrettes',
      techniquesLogged: 'techniques enregistrées',
      outOf10: 'Sur 10',
      last30Days: '30 derniers jours',
      given: 'données',
      caught: 'reçues',
      minutesTotal: 'minutes au total',
    },
    training: {
      trainingLog: 'Journal d\'Entraînement',
      sessionsThisWeek: 'séances cette semaine',
      rollingSummary: 'Résumé des Rounds',
      subsGiven: 'Soum. Données',
      ratio: 'Ratio',
      noSessionsYet: 'Pas encore de séances',
      logFirstSession: 'Enregistrez votre première séance pour commencer à suivre vos progrès',
      gi: 'Gi',
      noGi: 'No-Gi',
    },
    vault: {
      technicalVault: 'Coffre Technique',
      techniquesSaved: 'techniques sauvegardées',
      searchTechniques: 'Rechercher des techniques...',
      favorites: 'Favoris',
      guard: 'Garde',
      passing: 'Passage',
      submissions: 'Soum.',
      takedowns: 'Projections',
      escapes: 'Échappées',
      sweeps: 'Renversements',
      noResults: 'Aucun résultat',
      vaultEmpty: 'Votre coffre est vide',
      tryDifferentSearch: 'Essayez un autre terme de recherche',
      addTechniquesFromYoutube: 'Ajoutez des techniques depuis YouTube ou Instagram pour construire votre bibliothèque',
      beginner: 'Débutant',
      intermediate: 'Intermédiaire',
      pro: 'Pro',
      level: 'Niveau',
      editTechnique: 'Modifier la Technique',
    },
    mindmap: {
      strategyMaps: 'Cartes Stratégiques',
      buildGamePlan: 'Construisez votre plan de jeu',
      newStrategy: 'Nouvelle Stratégie',
      noStrategiesYet: 'Pas Encore de Stratégies',
      createFirstStrategy: 'Créez votre première carte stratégique pour visualiser votre plan de jeu BJJ',
      connections: 'connexions',
      addTechnique: 'Ajouter une Technique',
      tapFirstNode: 'Touchez le premier nœud pour démarrer la connexion',
      tapSecondNode: 'Touchez le deuxième nœud pour connecter',
      noTechniquesInVault: 'Pas encore de techniques dans votre coffre. Ajoutez-en d\'abord !',
      removeNode: 'Retirer cette technique de la stratégie ?',
      removeConnection: 'Supprimer cette connexion ?',
      deleteStrategy: 'Supprimer la Stratégie',
      confirmDeleteStrategy: 'Êtes-vous sûr de vouloir supprimer cette stratégie ?',
      strategyName: 'Nom de la stratégie',
      descriptionOptional: 'Description (optionnelle)',
      createStrategy: 'Créer la Stratégie',
      tapToAddTechniques: 'Touchez + pour ajouter des techniques de votre coffre',
      alreadyAdded: 'Cette technique est déjà dans votre carte stratégique',
      added: 'Ajouté',
      nodeSelectedAddLinked: 'Nœud sélectionné — touchez + pour ajouter une technique liée',
      addTechniquesFirst: 'Ajoutez d\'abord des techniques à votre coffre, puis vous pourrez les utiliser ici.',
      goToVault: 'Aller au Coffre',
    },
    coach: {
      aiBlackBelt: 'Ceinture Noire IA',
      yourPersonalCoach: 'Votre coach personnel',
      askYourCoach: 'Demandez à Votre Coach',
      getExpertAdvice: 'Obtenez des conseils d\'experts BJJ sur les techniques, stratégies, entraînement et préparation aux compétitions.',
      tryAsking: 'Essayez de demander :',
      takeKnowledgeQuiz: 'Faire le Quiz de Connaissances',
      askAnything: 'Demandez n\'importe quoi à votre coach...',
      thinking: 'Réflexion...',
      apiNote: 'Coaching alimenté par IA (prêt pour OpenAI/Gemini)',
    },
    profile: {
      profile: 'Profil',
      currentRank: 'Grade Actuel',
      stripes: 'Barrettes',
      daysTraining: 'Jours d\'Entraînement',
      totalSubs: 'Total Soum.',
      hoursTrained: 'Heures d\'Entraînement',
      notifications: 'Notifications',
      darkMode: 'Mode Sombre',
      privacy: 'Confidentialité',
      helpSupport: 'Aide & Support',
      signOut: 'Déconnexion',
      language: 'Langue',
      selectLanguage: 'Choisir la Langue',
      on: 'Activé',
      always: 'Toujours',
    },
    quiz: {
      knowledgeQuiz: 'Quiz de Connaissances',
      testYourKnowledge: 'Testez vos connaissances BJJ',
      question: 'Question',
      of: 'sur',
      next: 'Suivant',
      finish: 'Terminer',
      quizComplete: 'Quiz Terminé !',
      yourScore: 'Votre Score',
      tryAgain: 'Réessayer',
      backToCoach: 'Retour au Coach',
    },
    addSession: {
      addSession: 'Ajouter une Séance',
      sessionType: 'Type de Séance',
      duration: 'Durée',
      intensity: 'Intensité',
      partners: 'Partenaires d\'Entraînement',
      addPartner: 'Ajouter un partenaire',
      submissions: 'Soumissions',
      given: 'Données',
      caught: 'Reçues',
      notes: 'Notes',
      optionalNotes: 'Notes de séance optionnelles...',
      logSession: 'Enregistrer la Séance',
      selectDate: 'Sélectionner la Date',
      day: 'Jour',
      month: 'Mois',
      year: 'Année',
      editSession: 'Modifier la Séance',
      updateSession: 'Mettre à jour',
    },
    addTechnique: {
      addTechnique: 'Ajouter une Technique',
      techniqueName: 'Nom de la Technique',
      category: 'Catégorie',
      resourceUrl: 'URL de la Ressource',
      youtubeOrInstagram: 'Lien YouTube ou Instagram',
      notes: 'Notes',
      optionalNotes: 'Notes optionnelles sur cette technique...',
      saveTechnique: 'Enregistrer la Technique',
    },
    suggestedQuestions: [
      "Comment améliorer ma rétention de garde ?",
      "Meilleure chaîne de soumission depuis la garde fermée ?",
      "Conseils pour la préparation aux compétitions ?",
      "Comment casser les prises efficacement ?",
    ],
  },
  ar: {
    common: {
      all: 'الكل',
      add: 'إضافة',
      edit: 'تعديل',
      delete: 'حذف',
      cancel: 'إلغاء',
      save: 'حفظ',
      search: 'بحث',
      loading: 'جاري التحميل...',
      error: 'خطأ',
      success: 'نجاح',
      sessions: 'جلسات',
      techniques: 'تقنيات',
      minutes: 'دقائق',
      hours: 'ساعات',
      days: 'أيام',
      details: 'تفاصيل',
      less: 'أقل',
      more: 'أكثر',
    },
    tabs: {
      dashboard: 'لوحة التحكم',
      training: 'التدريب',
      vault: 'الخزنة',
      strategy: 'الاستراتيجية',
      coach: 'المدرب الذكي',
      profile: 'الملف الشخصي',
    },
    dashboard: {
      welcomeBack: 'مرحبًا بعودتك،',
      subRatio: 'نسبة الإخضاع',
      matTime: 'وقت التدريب',
      avgIntensity: 'متوسط الشدة',
      trainingConsistency: 'انتظام التدريب',
      gameMap: 'خريطة اللعب',
      lastSession: 'آخر جلسة',
      duration: 'المدة',
      intensity: 'الشدة',
      subs: 'إخضاع',
      currentRank: 'الرتبة الحالية',
      belt: 'حزام',
      stripe: 'شريط',
      stripes: 'أشرطة',
      techniquesLogged: 'تقنية مسجلة',
      outOf10: 'من 10',
      last30Days: 'آخر 30 يوم',
      given: 'منفذة',
      caught: 'متلقاة',
      minutesTotal: 'دقيقة إجمالاً',
    },
    training: {
      trainingLog: 'سجل التدريب',
      sessionsThisWeek: 'جلسات هذا الأسبوع',
      rollingSummary: 'ملخص المواجهات',
      subsGiven: 'الإخضاعات المنفذة',
      ratio: 'النسبة',
      noSessionsYet: 'لا توجد جلسات بعد',
      logFirstSession: 'سجل أول جلسة تدريب لبدء تتبع تقدمك',
      gi: 'جي',
      noGi: 'بدون جي',
    },
    vault: {
      technicalVault: 'الخزنة التقنية',
      techniquesSaved: 'تقنية محفوظة',
      searchTechniques: 'البحث عن تقنيات...',
      favorites: 'المفضلة',
      guard: 'الحراسة',
      passing: 'التمرير',
      submissions: 'الإخضاع',
      takedowns: 'الإسقاط',
      escapes: 'الهروب',
      sweeps: 'الكنس',
      noResults: 'لا توجد نتائج',
      vaultEmpty: 'خزنتك فارغة',
      tryDifferentSearch: 'جرب مصطلح بحث مختلف',
      addTechniquesFromYoutube: 'أضف تقنيات من يوتيوب أو إنستغرام لبناء مكتبتك',
      beginner: 'مبتدئ',
      intermediate: 'متوسط',
      pro: 'محترف',
      level: 'المستوى',
      editTechnique: 'تعديل التقنية',
    },
    mindmap: {
      strategyMaps: 'خرائط الاستراتيجية',
      buildGamePlan: 'ابنِ خطة لعبك',
      newStrategy: 'استراتيجية جديدة',
      noStrategiesYet: 'لا توجد استراتيجيات بعد',
      createFirstStrategy: 'أنشئ أول خريطة استراتيجية لتصور خطة لعبك في الجيو جيتسو',
      connections: 'اتصالات',
      addTechnique: 'إضافة تقنية',
      tapFirstNode: 'انقر على العقدة الأولى لبدء الاتصال',
      tapSecondNode: 'انقر على العقدة الثانية للربط',
      noTechniquesInVault: 'لا توجد تقنيات في خزنتك بعد. أضف بعضها أولاً!',
      removeNode: 'إزالة هذه التقنية من الاستراتيجية؟',
      removeConnection: 'إزالة هذا الاتصال؟',
      deleteStrategy: 'حذف الاستراتيجية',
      confirmDeleteStrategy: 'هل أنت متأكد من حذف هذه الاستراتيجية؟',
      strategyName: 'اسم الاستراتيجية',
      descriptionOptional: 'الوصف (اختياري)',
      createStrategy: 'إنشاء الاستراتيجية',
      tapToAddTechniques: 'انقر + لإضافة تقنيات من خزنتك',
      alreadyAdded: 'هذه التقنية موجودة بالفعل في خريطة استراتيجيتك',
      added: 'مُضاف',
      nodeSelectedAddLinked: 'تم تحديد العقدة — انقر + لإضافة تقنية مرتبطة',
      addTechniquesFirst: 'أضف تقنيات إلى خزنتك أولاً، ثم يمكنك استخدامها هنا.',
      goToVault: 'الذهاب إلى الخزنة',
    },
    coach: {
      aiBlackBelt: 'الحزام الأسود الذكي',
      yourPersonalCoach: 'مدربك الشخصي',
      askYourCoach: 'اسأل مدربك',
      getExpertAdvice: 'احصل على نصائح خبراء الجيو جيتسو حول التقنيات والاستراتيجيات والتدريب والتحضير للمنافسات.',
      tryAsking: 'جرب أن تسأل:',
      takeKnowledgeQuiz: 'خوض اختبار المعرفة',
      askAnything: 'اسأل مدربك أي شيء...',
      thinking: 'جاري التفكير...',
      apiNote: 'تدريب مدعوم بالذكاء الاصطناعي (جاهز لـ OpenAI/Gemini)',
    },
    profile: {
      profile: 'الملف الشخصي',
      currentRank: 'الرتبة الحالية',
      stripes: 'الأشرطة',
      daysTraining: 'أيام التدريب',
      totalSubs: 'إجمالي الإخضاعات',
      hoursTrained: 'ساعات التدريب',
      notifications: 'الإشعارات',
      darkMode: 'الوضع الداكن',
      privacy: 'الخصوصية',
      helpSupport: 'المساعدة والدعم',
      signOut: 'تسجيل الخروج',
      language: 'اللغة',
      selectLanguage: 'اختر اللغة',
      on: 'مفعّل',
      always: 'دائمًا',
    },
    quiz: {
      knowledgeQuiz: 'اختبار المعرفة',
      testYourKnowledge: 'اختبر معرفتك بالجيو جيتسو',
      question: 'سؤال',
      of: 'من',
      next: 'التالي',
      finish: 'إنهاء',
      quizComplete: 'اكتمل الاختبار!',
      yourScore: 'نتيجتك',
      tryAgain: 'حاول مرة أخرى',
      backToCoach: 'العودة للمدرب',
    },
    addSession: {
      addSession: 'إضافة جلسة',
      sessionType: 'نوع الجلسة',
      duration: 'المدة',
      intensity: 'الشدة',
      partners: 'شركاء التدريب',
      addPartner: 'إضافة شريك',
      submissions: 'الإخضاعات',
      given: 'منفذة',
      caught: 'متلقاة',
      notes: 'ملاحظات',
      optionalNotes: 'ملاحظات اختيارية للجلسة...',
      logSession: 'تسجيل الجلسة',
      selectDate: 'اختر التاريخ',
      day: 'اليوم',
      month: 'الشهر',
      year: 'السنة',
      editSession: 'تعديل الجلسة',
      updateSession: 'تحديث الجلسة',
    },
    addTechnique: {
      addTechnique: 'إضافة تقنية',
      techniqueName: 'اسم التقنية',
      category: 'الفئة',
      resourceUrl: 'رابط المصدر',
      youtubeOrInstagram: 'رابط يوتيوب أو إنستغرام',
      notes: 'ملاحظات',
      optionalNotes: 'ملاحظات اختيارية عن هذه التقنية...',
      saveTechnique: 'حفظ التقنية',
    },
    suggestedQuestions: [
      "كيف يمكنني تحسين الاحتفاظ بالحراسة؟",
      "أفضل سلسلة إخضاع من الحراسة المغلقة؟",
      "نصائح للتحضير للمنافسات؟",
      "كيف أكسر القبضات بفعالية؟",
    ],
  },
};

export const languageNames: Record<Language, string> = {
  en: 'English',
  fr: 'Français',
  ar: 'العربية',
};

export const isRTL = (lang: Language): boolean => lang === 'ar';
