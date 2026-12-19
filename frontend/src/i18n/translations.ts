import type { LanguageCode } from '../utils/preferencesStorage';

export interface TranslationDictionary {
  nav: {
    dashboard: string;
    projects: string;
    categories: string;
    tasks: string;
    team: string;
    settings: string;
    workspaceGroup: string;
    signOut: string;
    collapseSidebar: string;
    expandSidebar: string;
    openMenu: string;
    closeMenu: string;
    devflowHome: string;
  };
  navbar: {
    searchPlaceholder: string;
    searchAriaLabel: string;
    clearSearch: string;
    createTooltip: string;
    createOptionsLabel: string;
    newProject: string;
    newCategory: string;
    newTask: string;
    notifications: string;
    noNotifications: string;
    recentNotifications: string;
  };
  welcome: {
    greetingFallback: string;
    greetingMorning: string;
    greetingAfternoon: string;
    greetingEvening: string;
    summarySubtitle: string;
    locationLabel: string;
    locationLoading: string;
    locationUnavailable: string;
    locationError: string;
    todaysTasks: string;
    tasksPendingSuffix: string;
    allCaughtUp: string;
    upcomingDeadline: string;
    noDeadlines: string;
    projectProgress: string;
    tasksCount: string;
    latestActivity: string;
    noRecentActivity: string;
    filterAriaLabel: string;
    filterAll: string;
    filterOnTrack: string;
    filterInReview: string;
    filterAtRisk: string;
  };
  stats: {
    sectionLabel: string;
    activeProjects: string;
    completedTasks: string;
    inProgress: string;
    teamVelocity: string;
  };
  categories: {
    heading: string;
    allHeading: string;
    viewAll: string;
    badge: string;
    untitled: string;
    associationReady: string;
    loadingTitle: string;
    loadingMessage: string;
    errorTitle: string;
    errorFallback: string;
    networkError: string;
    emptyTitle: string;
    emptyHint: string;
    emptySearchTitle: string;
    emptySearchHint: string;
    countSingular: string;
    countPlural: string;
    editAction: string;
    deleteAction: string;
  };
  categoryModal: {
    title: string;
    closeLabel: string;
    fieldLabel: string;
    placeholder: string;
    cancel: string;
    submit: string;
    submitting: string;
    errorFallback: string;
    networkError: string;
  };
  editCategoryModal: {
    title: string;
    closeLabel: string;
    fieldLabel: string;
    placeholder: string;
    cancel: string;
    submit: string;
    submitting: string;
    notFoundError: string;
    conflictError: string;
    errorFallback: string;
    networkError: string;
  };
  deleteCategoryModal: {
    title: string;
    closeLabel: string;
    confirmPrefix: string;
    confirmSuffix: string;
    cancel: string;
    confirm: string;
    deleting: string;
    errorFallback: string;
    networkError: string;
  };
  projects: {
    activeHeading: string;
    allHeading: string;
    viewAll: string;
    createAction: string;
    emptyDefault: string;
    emptyFiltered: string;
    statusOnTrack: string;
    statusInReview: string;
    statusAtRisk: string;
    tasksLabel: string;
    assignedMembers: string;
  };
  projectModal: {
    title: string;
    closeLabel: string;
    requiredLabel: string;
    optionalLabel: string;
    titleLabel: string;
    titlePlaceholder: string;
    descriptionLabel: string;
    descriptionPlaceholder: string;
    categoryLabel: string;
    categoryPlaceholder: string;
    categoryEmpty: string;
    membersLabel: string;
    membersPlaceholder: string;
    membersSelectedLabel: string;
    membersRemovePrefix: string;
    membersEmpty: string;
    creatorLabel: string;
    creatorReadOnly: string;
    creatorFallback: string;
    cancel: string;
    submit: string;
  };
  throughput: {
    heading: string;
    completed: string;
    planned: string;
    empty: string;
    chartLabel: string;
  };
  tasksCard: {
    heading: string;
    createAction: string;
    untitled: string;
    checklistLabel: string;
    loadingTitle: string;
    loadingMessage: string;
    errorTitle: string;
    errorFallback: string;
    networkError: string;
    notFoundError: string;
    updateErrorFallback: string;
    checklistNotFoundError: string;
    checklistUpdateErrorFallback: string;
    markCompletedPrefix: string;
    markCompletedSuffix: string;
    markPendingPrefix: string;
    markPendingSuffix: string;
    markChecklistCompletedPrefix: string;
    markChecklistCompletedSuffix: string;
    markChecklistPendingPrefix: string;
    markChecklistPendingSuffix: string;
    empty: string;
    emptySearch: string;
    prioritySuffix: string;
    editAction: string;
    deleteAction: string;
  };
  taskModal: {
    title: string;
    closeLabel: string;
    titleLabel: string;
    titlePlaceholder: string;
    descriptionLabel: string;
    descriptionPlaceholder: string;
    checklistLabel: string;
    checklistPlaceholder: string;
    addChecklistItem: string;
    removeChecklistItem: string;
    toggleChecklistItem: string;
    checklistEmpty: string;
    cancel: string;
    submit: string;
    submitting: string;
    errorFallback: string;
    networkError: string;
  };
  editTaskModal: {
    title: string;
    closeLabel: string;
    titleLabel: string;
    titlePlaceholder: string;
    descriptionLabel: string;
    descriptionPlaceholder: string;
    checklistLabel: string;
    cancel: string;
    submit: string;
    submitting: string;
    notFoundError: string;
    conflictError: string;
    errorFallback: string;
    networkError: string;
  };
  deleteTaskModal: {
    title: string;
    closeLabel: string;
    confirmPrefix: string;
    confirmSuffix: string;
    cancel: string;
    confirm: string;
    deleting: string;
    errorFallback: string;
    networkError: string;
  };
  activity: {
    heading: string;
    subtitle: string;
    empty: string;
  };
  team: {
    heading: string;
    empty: string;
    emptySearch: string;
    activeTasksSuffix: string;
    online: string;
    focus: string;
    offline: string;
  };
  settings: {
    appearanceHeading: string;
    appearanceSubtitle: string;
    themeLabel: string;
    darkMode: string;
    lightMode: string;
    languageLabel: string;
    english: string;
    persian: string;
    profileHeading: string;
    profileSubtitle: string;
    userId: string;
    fullName: string;
    username: string;
    emailAddress: string;
    noProfile: string;
  };
  states: {
    loadingTitle: string;
    loadingMessage: string;
    errorTitle: string;
    errorDefault: string;
    errorServer: string;
    retry: string;
    backToSignIn: string;
    dismissNotification: string;
    welcomeBackFallback: string;
    projectCreateUnavailable: string;
    taskCreateUnavailable: string;
    categoryCreatedPrefix: string;
    categoryCreatedSuffix: string;
    categoryUpdatedPrefix: string;
    categoryUpdatedSuffix: string;
    categoryDeletedPrefix: string;
    categoryDeletedSuffix: string;
    taskCreatedPrefix: string;
    taskCreatedSuffix: string;
    taskUpdatedPrefix: string;
    taskUpdatedSuffix: string;
    taskDeletedPrefix: string;
    taskDeletedSuffix: string;
    taskEditUnavailable: string;
    taskDeleteUnavailable: string;
  };
  auth: {
    loginTitle: string;
    loginSubtitle: string;
    emailLabel: string;
    emailPlaceholder: string;
    passwordLabel: string;
    signIn: string;
    signingIn: string;
    noAccount: string;
    createAccountLink: string;
    serverConnectError: string;
    unexpectedServerError: string;
    registerTitle: string;
    registerSubtitle: string;
    stepOf: string;
    stepCredentials: string;
    stepProfile: string;
    registerPasswordPlaceholder: string;
    continueBtn: string;
    fullNameLabel: string;
    fullNamePlaceholder: string;
    usernameLabel: string;
    usernamePlaceholder: string;
    backBtn: string;
    creatingAccount: string;
    createAccountBtn: string;
    alreadyHaveAccount: string;
    signInLink: string;
    verifyTitle: string;
    verificationCodeLabel: string;
    verifying: string;
    verifyEmailBtn: string;
    backToRegistration: string;
    showPassword: string;
    hidePassword: string;
  };
}

export const TRANSLATIONS: Record<LanguageCode, TranslationDictionary> = {
  en: {
    nav: {
      dashboard: 'Dashboard',
      projects: 'Projects',
      categories: 'Categories',
      tasks: 'Tasks',
      team: 'Team',
      settings: 'Settings',
      workspaceGroup: 'Workspace',
      signOut: 'Sign out',
      collapseSidebar: 'Collapse sidebar',
      expandSidebar: 'Expand sidebar',
      openMenu: 'Toggle navigation menu',
      closeMenu: 'Close navigation menu',
      devflowHome: 'DevFlow home',
    },
    navbar: {
      searchPlaceholder: 'Search...',
      searchAriaLabel: 'Search projects, tasks, and categories',
      clearSearch: 'Clear search',
      createTooltip: 'Create',
      createOptionsLabel: 'Create options',
      newProject: 'New Project',
      newCategory: 'New Category',
      newTask: 'New Task',
      notifications: 'Notifications',
      noNotifications: 'No new notifications.',
      recentNotifications: 'Workspace Updates',
    },
    welcome: {
      greetingFallback: 'Welcome',
      greetingMorning: 'Good morning',
      greetingAfternoon: 'Good afternoon',
      greetingEvening: 'Good evening',
      summarySubtitle: 'Overview of your active projects, tasks, and upcoming deadlines.',
      locationLabel: 'Location',
      locationLoading: 'Detecting location...',
      locationUnavailable: 'Location unavailable',
      locationError: 'Unable to detect location',
      todaysTasks: "Today's Tasks",
      tasksPendingSuffix: 'pending',
      allCaughtUp: 'All caught up',
      upcomingDeadline: 'Upcoming Deadline',
      noDeadlines: 'No pending deadlines',
      projectProgress: 'Project Progress',
      tasksCount: 'tasks',
      latestActivity: 'Latest Activity',
      noRecentActivity: 'No recent updates',
      filterAriaLabel: 'Filter projects by status',
      filterAll: 'All',
      filterOnTrack: 'On Track',
      filterInReview: 'In Review',
      filterAtRisk: 'At Risk',
    },
    stats: {
      sectionLabel: 'Workspace statistics',
      activeProjects: 'Active Projects',
      completedTasks: 'Completed Tasks',
      inProgress: 'In Progress',
      teamVelocity: 'Team Velocity',
    },
    categories: {
      heading: 'Categories',
      allHeading: 'All Categories',
      viewAll: 'View all',
      badge: 'Category',
      untitled: 'Untitled Category',
      associationReady: 'Ready for project association',
      loadingTitle: 'Loading categories',
      loadingMessage: 'Retrieving categories from the server...',
      errorTitle: 'Unable to load categories',
      errorFallback: 'Unable to load categories. Please try again.',
      networkError:
        'Unable to connect to the server. Please check your connection and try again.',
      emptyTitle: 'No categories yet.',
      emptyHint: 'Use the + button in the top bar to add a category.',
      emptySearchTitle: 'No categories match the current search.',
      emptySearchHint: 'Try a different keyword or clear the search input.',
      countSingular: 'category',
      countPlural: 'categories',
      editAction: 'Edit category',
      deleteAction: 'Delete category',
    },
    categoryModal: {
      title: 'Create Category',
      closeLabel: 'Close modal',
      fieldLabel: 'Title',
      placeholder: 'e.g. Platform Engineering',
      cancel: 'Cancel',
      submit: 'Create Category',
      submitting: 'Creating...',
      errorFallback: 'Unable to create category. Please try again.',
      networkError: 'Unable to connect to the server. Please check your connection and try again.',
    },
    editCategoryModal: {
      title: 'Edit Category',
      closeLabel: 'Close modal',
      fieldLabel: 'Title',
      placeholder: 'e.g. Platform Engineering',
      cancel: 'Cancel',
      submit: 'Save Changes',
      submitting: 'Saving...',
      notFoundError: 'Category not found. It may have been deleted.',
      conflictError: 'A category with this title already exists.',
      errorFallback: 'Unable to update category. Please try again.',
      networkError: 'Unable to connect to the server. Please check your connection and try again.',
    },
    deleteCategoryModal: {
      title: 'Delete Category',
      closeLabel: 'Close modal',
      confirmPrefix: 'Are you sure you want to delete "',
      confirmSuffix: '"? This action cannot be undone.',
      cancel: 'Cancel',
      confirm: 'Delete Category',
      deleting: 'Deleting...',
      errorFallback: 'Unable to delete category. Please try again.',
      networkError: 'Unable to connect to the server. Please check your connection and try again.',
    },
    projects: {
      activeHeading: 'Active Projects',
      allHeading: 'All Projects',
      viewAll: 'View all',
      createAction: 'Create Project',
      emptyDefault: 'No projects available.',
      emptyFiltered: 'No projects match the current filter.',
      statusOnTrack: 'On Track',
      statusInReview: 'In Review',
      statusAtRisk: 'At Risk',
      tasksLabel: 'tasks',
      assignedMembers: 'Assigned members',
    },
    projectModal: {
      title: 'Create Project',
      closeLabel: 'Close modal',
      requiredLabel: 'Required',
      optionalLabel: 'Optional',
      titleLabel: 'Project Title',
      titlePlaceholder: 'e.g. DevFlow Core Platform',
      descriptionLabel: 'Description',
      descriptionPlaceholder: 'Add a brief overview of the project...',
      categoryLabel: 'Category',
      categoryPlaceholder: 'Select a category',
      categoryEmpty: 'No categories available.',
      membersLabel: 'Project Members',
      membersPlaceholder: 'Select project members',
      membersSelectedLabel: 'Selected project members',
      membersRemovePrefix: 'Remove',
      membersEmpty: 'No members available.',
      creatorLabel: 'Creator',
      creatorReadOnly: 'Read-only',
      creatorFallback: 'Authenticated user',
      cancel: 'Cancel',
      submit: 'Create Project',
    },
    throughput: {
      heading: 'Task Statistics',
      completed: 'Completed',
      planned: 'Planned',
      empty: 'No task statistics available.',
      chartLabel: 'Weekly task completion chart',
    },
    tasksCard: {
      heading: 'My Tasks',
      createAction: 'Create Task',
      untitled: 'Untitled Task',
      checklistLabel: 'Checklist',
      loadingTitle: 'Loading tasks',
      loadingMessage: 'Retrieving your tasks from the server...',
      errorTitle: 'Unable to load tasks',
      errorFallback: 'Unable to load tasks. Please try again.',
      networkError:
        'Unable to connect to the server. Please check your connection and try again.',
      notFoundError: 'Task not found. It may have been deleted.',
      updateErrorFallback: 'Unable to update task status. Please try again.',
      checklistNotFoundError: 'Checklist item or task not found. It may have been deleted.',
      checklistUpdateErrorFallback:
        'Unable to update checklist item status. Please try again.',
      markCompletedPrefix: 'Mark "',
      markCompletedSuffix: '" as completed',
      markPendingPrefix: 'Mark "',
      markPendingSuffix: '" as pending',
      markChecklistCompletedPrefix: 'Mark checklist item "',
      markChecklistCompletedSuffix: '" as completed',
      markChecklistPendingPrefix: 'Mark checklist item "',
      markChecklistPendingSuffix: '" as pending',
      empty: 'No tasks available.',
      emptySearch: 'No tasks match the current search.',
      prioritySuffix: 'priority',
      editAction: 'Edit task',
      deleteAction: 'Delete task',
    },
    taskModal: {
      title: 'Create Task',
      closeLabel: 'Close modal',
      titleLabel: 'Title',
      titlePlaceholder: 'e.g. Implement API integration',
      descriptionLabel: 'Description',
      descriptionPlaceholder: 'Add details, context, or acceptance notes...',
      checklistLabel: 'Checklist',
      checklistPlaceholder: 'Add a checklist item...',
      addChecklistItem: 'Add',
      removeChecklistItem: 'Remove checklist item',
      toggleChecklistItem: 'Toggle checklist item',
      checklistEmpty: 'No checklist items added yet.',
      cancel: 'Cancel',
      submit: 'Create Task',
      submitting: 'Creating...',
      errorFallback: 'Unable to create task. Please try again.',
      networkError:
        'Unable to connect to the server. Please check your connection and try again.',
    },
    editTaskModal: {
      title: 'Edit Task',
      closeLabel: 'Close modal',
      titleLabel: 'Title',
      titlePlaceholder: 'e.g. Implement API integration',
      descriptionLabel: 'Description',
      descriptionPlaceholder: 'Add details, context, or acceptance notes...',
      checklistLabel: 'Checklist',
      cancel: 'Cancel',
      submit: 'Save Changes',
      submitting: 'Saving...',
      notFoundError: 'Task not found. It may have been deleted.',
      conflictError: 'A task with this title already exists.',
      errorFallback: 'Unable to update task. Please try again.',
      networkError:
        'Unable to connect to the server. Please check your connection and try again.',
    },
    deleteTaskModal: {
      title: 'Delete Task',
      closeLabel: 'Close modal',
      confirmPrefix: 'Are you sure you want to delete "',
      confirmSuffix: '"? This action cannot be undone.',
      cancel: 'Cancel',
      confirm: 'Delete Task',
      deleting: 'Deleting...',
      errorFallback: 'Unable to delete task. Please try again.',
      networkError:
        'Unable to connect to the server. Please check your connection and try again.',
    },
    activity: {
      heading: 'Recent Activity',
      subtitle: 'Latest updates across your team',
      empty: 'No recent activity.',
    },
    team: {
      heading: 'Team Members',
      empty: 'No team members available.',
      emptySearch: 'No team members match the current search.',
      activeTasksSuffix: 'active tasks',
      online: 'online',
      focus: 'focus',
      offline: 'offline',
    },
    settings: {
      appearanceHeading: 'Preferences',
      appearanceSubtitle: 'Customize your workspace theme and display language',
      themeLabel: 'Theme',
      darkMode: 'Dark Mode',
      lightMode: 'Light Mode',
      languageLabel: 'Language',
      english: 'English',
      persian: 'فارسی (Persian)',
      profileHeading: 'Workspace Profile',
      profileSubtitle: 'Authenticated account details returned by the backend',
      userId: 'User ID',
      fullName: 'Full Name',
      username: 'Username',
      emailAddress: 'Email Address',
      noProfile: 'No user profile details available.',
    },
    states: {
      loadingTitle: 'Loading dashboard',
      loadingMessage: 'Retrieving your workspace data from the server...',
      errorTitle: 'Unable to load dashboard',
      errorDefault: 'Unable to load dashboard data. Please try again.',
      errorServer: 'An unexpected server error occurred. Please try again.',
      retry: 'Retry',
      backToSignIn: 'Back to Sign In',
      dismissNotification: 'Dismiss notification',
      welcomeBackFallback: 'Welcome back',
      projectCreateUnavailable: 'Project creation will be available in an upcoming update.',
      taskCreateUnavailable: 'Task creation will be available in an upcoming update.',
      categoryCreatedPrefix: 'Category "',
      categoryCreatedSuffix: '" created.',
      categoryUpdatedPrefix: 'Category "',
      categoryUpdatedSuffix: '" updated.',
      categoryDeletedPrefix: 'Category "',
      categoryDeletedSuffix: '" deleted.',
      taskCreatedPrefix: 'Task "',
      taskCreatedSuffix: '" created.',
      taskUpdatedPrefix: 'Task "',
      taskUpdatedSuffix: '" updated.',
      taskDeletedPrefix: 'Task "',
      taskDeletedSuffix: '" deleted.',
      taskEditUnavailable: 'Task editing will be available in an upcoming update.',
      taskDeleteUnavailable: 'Task deletion will be available in an upcoming update.',
    },
    auth: {
      loginTitle: 'Welcome back',
      loginSubtitle: 'Sign in to your DevFlow workspace',
      emailLabel: 'Email address',
      emailPlaceholder: 'you@company.com',
      passwordLabel: 'Password',
      signIn: 'Sign in',
      signingIn: 'Signing in...',
      noAccount: "Don't have an account?",
      createAccountLink: 'Create account',
      serverConnectError: 'Unable to connect to the server. Please try again.',
      unexpectedServerError: 'An unexpected server error occurred. Please try again.',
      registerTitle: 'Create your account',
      registerSubtitle: 'Start managing projects and workflows with DevFlow',
      stepOf: 'Step {step} of 2',
      stepCredentials: 'Account credentials',
      stepProfile: 'Profile details',
      registerPasswordPlaceholder: 'Enter your password',
      continueBtn: 'Continue',
      fullNameLabel: 'Full name',
      fullNamePlaceholder: 'Alex Morgan',
      usernameLabel: 'Username',
      usernamePlaceholder: 'alexmorgan',
      backBtn: 'Back',
      creatingAccount: 'Creating account...',
      createAccountBtn: 'Create account',
      alreadyHaveAccount: 'Already have an account?',
      signInLink: 'Sign in',
      verifyTitle: 'Verify Your Email',
      verificationCodeLabel: 'Verification code',
      verifying: 'Verifying...',
      verifyEmailBtn: 'Verify Email',
      backToRegistration: 'Back to registration',
      showPassword: 'Show password',
      hidePassword: 'Hide password',
    },
  },
  fa: {
    nav: {
      dashboard: 'داشبورد',
      projects: 'پروژه‌ها',
      categories: 'دسته‌بندی‌ها',
      tasks: 'کارها',
      team: 'تیم',
      settings: 'تنظیمات',
      workspaceGroup: 'فضای کاری',
      signOut: 'خروج از حساب',
      collapseSidebar: 'بستن نوار کناری',
      expandSidebar: 'باز کردن نوار کناری',
      openMenu: 'باز کردن منوی ناوبری',
      closeMenu: 'بستن منوی ناوبری',
      devflowHome: 'صفحه اصلی DevFlow',
    },
    navbar: {
      searchPlaceholder: 'جستجو...',
      searchAriaLabel: 'جستجو در پروژه‌ها، کارها و دسته‌بندی‌ها',
      clearSearch: 'پاک کردن جستجو',
      createTooltip: 'ایجاد',
      createOptionsLabel: 'گزینه‌های ایجاد',
      newProject: 'پروژه جدید',
      newCategory: 'دسته‌بندی جدید',
      newTask: 'کار جدید',
      notifications: 'اعلان‌ها',
      noNotifications: 'اعلان جدیدی وجود ندارد.',
      recentNotifications: 'به‌روزرسانی‌های فضای کاری',
    },
    welcome: {
      greetingFallback: 'خوش آمدید',
      greetingMorning: 'صبح بخیر',
      greetingAfternoon: 'ظهر بخیر',
      greetingEvening: 'عصر بخیر',
      summarySubtitle: 'خلاصه پروژه‌های فعال، کارهای در جریان و مهلت‌های پیش‌رو.',
      locationLabel: 'موقعیت مکانی',
      locationLoading: 'در حال دریافت موقعیت...',
      locationUnavailable: 'موقعیت در دسترس نیست',
      locationError: 'دریافت موقعیت امکان‌پذیر نشد',
      todaysTasks: 'کارهای امروز',
      tasksPendingSuffix: 'در انتظار',
      allCaughtUp: 'همه انجام شده',
      upcomingDeadline: 'نزدیک‌ترین مهلت',
      noDeadlines: 'مهلت فعالی ثبت نشده',
      projectProgress: 'پیشرفت پروژه‌ها',
      tasksCount: 'کار',
      latestActivity: 'آخرین فعالیت',
      noRecentActivity: 'فعالیت جدیدی وجود ندارد',
      filterAriaLabel: 'فیلتر پروژه‌ها بر اساس وضعیت',
      filterAll: 'همه',
      filterOnTrack: 'طبق برنامه',
      filterInReview: 'در حال بررسی',
      filterAtRisk: 'در معرض خطر',
    },
    stats: {
      sectionLabel: 'آمار فضای کاری',
      activeProjects: 'پروژه‌های فعال',
      completedTasks: 'کارهای تکمیل‌شده',
      inProgress: 'در حال انجام',
      teamVelocity: 'سرعت تیم',
    },
    categories: {
      heading: 'دسته‌بندی‌ها',
      allHeading: 'همه دسته‌بندی‌ها',
      viewAll: 'مشاهده همه',
      badge: 'دسته‌بندی',
      untitled: 'دسته‌بندی بدون عنوان',
      associationReady: 'آماده اتصال به پروژه‌ها',
      loadingTitle: 'در حال بارگذاری دسته‌بندی‌ها',
      loadingMessage: 'در حال دریافت دسته‌بندی‌ها از سرور...',
      errorTitle: 'خطا در بارگذاری دسته‌بندی‌ها',
      errorFallback: 'بارگذاری دسته‌بندی‌ها ناموفق بود. لطفاً دوباره تلاش کنید.',
      networkError:
        'امکان برقراری ارتباط با سرور وجود ندارد. لطفاً اتصال اینترنت خود را بررسی کرده و دوباره تلاش کنید.',
      emptyTitle: 'هنوز دسته‌بندی ایجاد نشده است.',
      emptyHint: 'برای افزودن دسته‌بندی از دکمه + در نوار بالا استفاده کنید.',
      emptySearchTitle: 'دسته‌بندی مطابق جستجو پیدا نشد.',
      emptySearchHint: 'عبارت دیگری امتحان کنید یا جستجو را پاک کنید.',
      countSingular: 'دسته‌بندی',
      countPlural: 'دسته‌بندی',
      editAction: 'ویرایش دسته‌بندی',
      deleteAction: 'حذف دسته‌بندی',
    },
    categoryModal: {
      title: 'ایجاد دسته‌بندی',
      closeLabel: 'بستن پنجره',
      fieldLabel: 'عنوان',
      placeholder: 'مثلاً مهندسی پلتفرم',
      cancel: 'انصراف',
      submit: 'ایجاد دسته‌بندی',
      submitting: 'در حال ایجاد...',
      errorFallback: 'ایجاد دسته‌بندی ناموفق بود. لطفاً دوباره تلاش کنید.',
      networkError: 'امکان برقراری ارتباط با سرور وجود ندارد. لطفاً اتصال اینترنت خود را بررسی کرده و دوباره تلاش کنید.',
    },
    editCategoryModal: {
      title: 'ویرایش دسته‌بندی',
      closeLabel: 'بستن پنجره',
      fieldLabel: 'عنوان',
      placeholder: 'مثلاً مهندسی پلتفرم',
      cancel: 'انصراف',
      submit: 'ذخیره تغییرات',
      submitting: 'در حال ذخیره...',
      notFoundError: 'دسته‌بندی مورد نظر یافت نشد. ممکن است قبلاً حذف شده باشد.',
      conflictError: 'دسته‌بندی دیگری با این عنوان از قبل وجود دارد.',
      errorFallback: 'به‌روزرسانی دسته‌بندی ناموفق بود. لطفاً دوباره تلاش کنید.',
      networkError: 'امکان برقراری ارتباط با سرور وجود ندارد. لطفاً اتصال اینترنت خود را بررسی کرده و دوباره تلاش کنید.',
    },
    deleteCategoryModal: {
      title: 'حذف دسته‌بندی',
      closeLabel: 'بستن پنجره',
      confirmPrefix: 'آیا از حذف دسته‌بندی «',
      confirmSuffix: '» مطمئن هستید؟ این عملیات قابل بازگشت نیست.',
      cancel: 'انصراف',
      confirm: 'حذف دسته‌بندی',
      deleting: 'در حال حذف...',
      errorFallback: 'حذف دسته‌بندی ناموفق بود. لطفاً دوباره تلاش کنید.',
      networkError: 'امکان برقراری ارتباط با سرور وجود ندارد. لطفاً اتصال اینترنت خود را بررسی کرده و دوباره تلاش کنید.',
    },
    projects: {
      activeHeading: 'پروژه‌های فعال',
      allHeading: 'همه پروژه‌ها',
      viewAll: 'مشاهده همه',
      createAction: 'ایجاد پروژه',
      emptyDefault: 'پروژه‌ای موجود نیست.',
      emptyFiltered: 'پروژه‌ای مطابق فیلتر فعلی یافت نشد.',
      statusOnTrack: 'طبق برنامه',
      statusInReview: 'در حال بررسی',
      statusAtRisk: 'در معرض خطر',
      tasksLabel: 'کار',
      assignedMembers: 'اعضای تخصیص‌یافته',
    },
    projectModal: {
      title: 'ایجاد پروژه',
      closeLabel: 'بستن پنجره',
      requiredLabel: 'الزامی',
      optionalLabel: 'اختیاری',
      titleLabel: 'عنوان پروژه',
      titlePlaceholder: 'مثلاً پلتفرم هسته DevFlow',
      descriptionLabel: 'توضیحات',
      descriptionPlaceholder: 'توضیح کوتاهی درباره پروژه بنویسید...',
      categoryLabel: 'دسته‌بندی',
      categoryPlaceholder: 'انتخاب دسته‌بندی',
      categoryEmpty: 'دسته‌بندی‌ای موجود نیست.',
      membersLabel: 'اعضای پروژه',
      membersPlaceholder: 'انتخاب اعضای پروژه',
      membersSelectedLabel: 'اعضای انتخاب‌شده پروژه',
      membersRemovePrefix: 'حذف',
      membersEmpty: 'عضوی موجود نیست.',
      creatorLabel: 'سازنده',
      creatorReadOnly: 'فقط خواندنی',
      creatorFallback: 'کاربر احراز هویت‌شده',
      cancel: 'انصراف',
      submit: 'ایجاد پروژه',
    },
    throughput: {
      heading: 'آمار کارها',
      completed: 'تکمیل‌شده',
      planned: 'برنامه‌ریزی‌شده',
      empty: 'آمار کارها در دسترس نیست.',
      chartLabel: 'نمودار هفتگی تکمیل کارها',
    },
    tasksCard: {
      heading: 'کارهای من',
      createAction: 'ایجاد کار',
      untitled: 'کار بدون عنوان',
      checklistLabel: 'چک‌لیست',
      loadingTitle: 'در حال بارگذاری کارها',
      loadingMessage: 'در حال دریافت کارهای شما از سرور...',
      errorTitle: 'خطا در بارگذاری کارها',
      errorFallback: 'بارگذاری کارها ناموفق بود. لطفاً دوباره تلاش کنید.',
      networkError:
        'امکان برقراری ارتباط با سرور وجود ندارد. لطفاً اتصال اینترنت خود را بررسی کرده و دوباره تلاش کنید.',
      notFoundError: 'کار مورد نظر یافت نشد. ممکن است قبلاً حذف شده باشد.',
      updateErrorFallback: 'به‌روزرسانی وضعیت کار ناموفق بود. لطفاً دوباره تلاش کنید.',
      checklistNotFoundError:
        'مورد چک‌لیست یا کار مورد نظر یافت نشد. ممکن است قبلاً حذف شده باشد.',
      checklistUpdateErrorFallback:
        'به‌روزرسانی وضعیت مورد چک‌لیست ناموفق بود. لطفاً دوباره تلاش کنید.',
      markCompletedPrefix: 'علامت‌گذاری «',
      markCompletedSuffix: '» به عنوان تکمیل‌شده',
      markPendingPrefix: 'علامت‌گذاری «',
      markPendingSuffix: '» به عنوان در انتظار',
      markChecklistCompletedPrefix: 'علامت‌گذاری مورد چک‌لیست «',
      markChecklistCompletedSuffix: '» به عنوان تکمیل‌شده',
      markChecklistPendingPrefix: 'علامت‌گذاری مورد چک‌لیست «',
      markChecklistPendingSuffix: '» به عنوان در انتظار',
      empty: 'کاری ثبت نشده است.',
      emptySearch: 'کاری مطابق جستجوی فعلی یافت نشد.',
      prioritySuffix: 'اولویت',
      editAction: 'ویرایش کار',
      deleteAction: 'حذف کار',
    },
    taskModal: {
      title: 'ایجاد کار',
      closeLabel: 'بستن پنجره',
      titleLabel: 'عنوان',
      titlePlaceholder: 'مثلاً پیاده‌سازی اتصال API',
      descriptionLabel: 'توضیحات',
      descriptionPlaceholder: 'جزئیات یا توضیحات کار را بنویسید...',
      checklistLabel: 'چک‌لیست',
      checklistPlaceholder: 'افزودن مورد چک‌لیست...',
      addChecklistItem: 'افزودن',
      removeChecklistItem: 'حذف مورد چک‌لیست',
      toggleChecklistItem: 'تغییر وضعیت مورد چک‌لیست',
      checklistEmpty: 'هنوز موردی به چک‌لیست اضافه نشده است.',
      cancel: 'انصراف',
      submit: 'ایجاد کار',
      submitting: 'در حال ایجاد...',
      errorFallback: 'ایجاد کار ناموفق بود. لطفاً دوباره تلاش کنید.',
      networkError:
        'امکان برقراری ارتباط با سرور وجود ندارد. لطفاً اتصال اینترنت خود را بررسی کرده و دوباره تلاش کنید.',
    },
    editTaskModal: {
      title: 'ویرایش کار',
      closeLabel: 'بستن پنجره',
      titleLabel: 'عنوان',
      titlePlaceholder: 'مثلاً پیاده‌سازی اتصال API',
      descriptionLabel: 'توضیحات',
      descriptionPlaceholder: 'جزئیات یا توضیحات کار را بنویسید...',
      checklistLabel: 'چک‌لیست',
      cancel: 'انصراف',
      submit: 'ذخیره تغییرات',
      submitting: 'در حال ذخیره...',
      notFoundError: 'کار مورد نظر یافت نشد. ممکن است قبلاً حذف شده باشد.',
      conflictError: 'کار دیگری با این عنوان از قبل وجود دارد.',
      errorFallback: 'به‌روزرسانی کار ناموفق بود. لطفاً دوباره تلاش کنید.',
      networkError:
        'امکان برقراری ارتباط با سرور وجود ندارد. لطفاً اتصال اینترنت خود را بررسی کرده و دوباره تلاش کنید.',
    },
    deleteTaskModal: {
      title: 'حذف کار',
      closeLabel: 'بستن پنجره',
      confirmPrefix: 'آیا از حذف کار «',
      confirmSuffix: '» مطمئن هستید؟ این عملیات قابل بازگشت نیست.',
      cancel: 'انصراف',
      confirm: 'حذف کار',
      deleting: 'در حال حذف...',
      errorFallback: 'حذف کار ناموفق بود. لطفاً دوباره تلاش کنید.',
      networkError:
        'امکان برقراری ارتباط با سرور وجود ندارد. لطفاً اتصال اینترنت خود را بررسی کرده و دوباره تلاش کنید.',
    },
    activity: {
      heading: 'فعالیت‌های اخیر',
      subtitle: 'آخرین به‌روزرسانی‌های تیم شما',
      empty: 'فعالیت اخیری وجود ندارد.',
    },
    team: {
      heading: 'اعضای تیم',
      empty: 'عضو تیمی ثبت نشده است.',
      emptySearch: 'عضوی مطابق جستجوی فعلی یافت نشد.',
      activeTasksSuffix: 'کار فعال',
      online: 'آنلاین',
      focus: 'در حال تمرکز',
      offline: 'آفلاین',
    },
    settings: {
      appearanceHeading: 'تنظیمات ظاهری و زبان',
      appearanceSubtitle: 'پوسته و زبان نمایش فضای کاری خود را انتخاب کنید',
      themeLabel: 'پوسته',
      darkMode: 'حالت تیره',
      lightMode: 'حالت روشن',
      languageLabel: 'زبان',
      english: 'English',
      persian: 'فارسی',
      profileHeading: 'پروفایل حساب کاربری',
      profileSubtitle: 'جزئیات حساب احراز هویت‌شده دریافت‌شده از سرور',
      userId: 'شناسه کاربری',
      fullName: 'نام کامل',
      username: 'نام کاربری',
      emailAddress: 'نشانی ایمیل',
      noProfile: 'اطلاعات کاربری در دسترس نیست.',
    },
    states: {
      loadingTitle: 'در حال بارگذاری داشبورد',
      loadingMessage: 'در حال دریافت اطلاعات فضای کاری از سرور...',
      errorTitle: 'خطا در بارگذاری داشبورد',
      errorDefault: 'بارگذاری اطلاعات داشبورد امکان‌پذیر نشد. لطفاً دوباره تلاش کنید.',
      errorServer: 'خطای غیرمنتظره‌ای در سرور رخ داد. لطفاً دوباره تلاش کنید.',
      retry: 'تلاش مجدد',
      backToSignIn: 'بازگشت به ورود',
      dismissNotification: 'بستن اعلان',
      welcomeBackFallback: 'خوش آمدید',
      projectCreateUnavailable: 'ایجاد پروژه در به‌روزرسانی بعدی فعال خواهد شد.',
      taskCreateUnavailable: 'ایجاد کار در به‌روزرسانی بعدی فعال خواهد شد.',
      categoryCreatedPrefix: 'دسته‌بندی «',
      categoryCreatedSuffix: '» ایجاد شد.',
      categoryUpdatedPrefix: 'دسته‌بندی «',
      categoryUpdatedSuffix: '» به‌روزرسانی شد.',
      categoryDeletedPrefix: 'دسته‌بندی «',
      categoryDeletedSuffix: '» حذف شد.',
      taskCreatedPrefix: 'کار «',
      taskCreatedSuffix: '» ایجاد شد.',
      taskUpdatedPrefix: 'کار «',
      taskUpdatedSuffix: '» به‌روزرسانی شد.',
      taskDeletedPrefix: 'کار «',
      taskDeletedSuffix: '» حذف شد.',
      taskEditUnavailable: 'ویرایش کار در به‌روزرسانی بعدی فعال خواهد شد.',
      taskDeleteUnavailable: 'حذف کار در به‌روزرسانی بعدی فعال خواهد شد.',
    },
    auth: {
      loginTitle: 'خوش آمدید',
      loginSubtitle: 'وارد فضای کاری DevFlow خود شوید',
      emailLabel: 'نشانی ایمیل',
      emailPlaceholder: 'you@company.com',
      passwordLabel: 'رمز عبور',
      signIn: 'ورود',
      signingIn: 'در حال ورود...',
      noAccount: 'حساب کاربری ندارید؟',
      createAccountLink: 'ساخت حساب کاربری',
      serverConnectError: 'امکان برقراری ارتباط با سرور وجود ندارد. لطفاً دوباره تلاش کنید.',
      unexpectedServerError: 'خطای غیرمنتظره‌ای در سرور رخ داد. لطفاً دوباره تلاش کنید.',
      registerTitle: 'ساخت حساب کاربری',
      registerSubtitle: 'مدیریت پروژه‌ها و جریان کار را با DevFlow آغاز کنید',
      stepOf: 'مرحله {step} از ۲',
      stepCredentials: 'اطلاعات ورود',
      stepProfile: 'جزئیات پروفایل',
      registerPasswordPlaceholder: 'رمز عبور خود را وارد کنید',
      continueBtn: 'ادامه',
      fullNameLabel: 'نام کامل',
      fullNamePlaceholder: 'الکس مورگان',
      usernameLabel: 'نام کاربری',
      usernamePlaceholder: 'alexmorgan',
      backBtn: 'بازگشت',
      creatingAccount: 'در حال ساخت حساب...',
      createAccountBtn: 'ساخت حساب کاربری',
      alreadyHaveAccount: 'قبلاً حساب کاربری ساخته‌اید؟',
      signInLink: 'ورود',
      verifyTitle: 'تایید ایمیل',
      verificationCodeLabel: 'کد تایید',
      verifying: 'در حال تایید...',
      verifyEmailBtn: 'تایید ایمیل',
      backToRegistration: 'بازگشت به ثبت‌نام',
      showPassword: 'نمایش رمز عبور',
      hidePassword: 'مخفی کردن رمز عبور',
    },
  },
};
