// Source of truth for message keys: vi.ts must define every key here
// (it is typed Record<MessageKey, string>, so a missing key fails typecheck).
export const en = {
  // common
  'common.genericError': 'Something went wrong',
  'common.dismiss': 'Dismiss',
  'common.close': 'Close',
  'common.language': 'Language',

  // auth
  'login.subtitleLogin': 'Sign in to your workspace',
  'login.subtitleRegister': 'Create your account',
  'login.fullName': 'Full name',
  'login.email': 'Email',
  'login.password': 'Password',
  'login.passwordHint': 'At least 8 characters',
  'login.submitLogin': 'Sign in',
  'login.submitRegister': 'Create account',
  'login.noAccount': "Don't have an account?",
  'login.haveAccount': 'Already have an account?',
  'login.signUp': 'Sign up',
  'login.signIn': 'Sign in',

  // navigation
  'nav.projects': 'Projects',
  'nav.signOut': 'Sign out',
  'nav.openMenu': 'Open menu',

  // dashboard
  'projects.title': 'Projects',
  'projects.subtitle': 'A project groups the files and data of one workspace.',
  'projects.cancel': 'Cancel',
  'projects.new': '+ New project',
  'projects.createTitle': 'Create project',
  'projects.name': 'Name',
  'projects.namePlaceholder': 'e.g. Acme Marketing',
  'projects.timezone': 'Timezone',
  'projects.create': 'Create project',
  'projects.empty': 'No projects yet. Create your first one to get started.',
  'projects.meta': '{tz} · created {date}',
  'projects.loadFailed': 'Failed to load projects',
  'projects.createFailed': 'Failed to create project',

  // statuses (media)
  'status.PENDING': 'pending',
  'status.SYNCED': 'ready',
  'status.FAILED': 'failed',
  'status.PURGED': 'deleted',

  // project page
  'project.notFound': 'Project not found.',
  'project.backToProjects': 'Back to projects',
  'project.back': '← Projects',
  'project.subtitle': '{tz}',
  'project.loadFailed': 'Failed to load project',

  // media
  'media.title': 'Media',
  'media.upload': 'Upload file',
  'media.uploading': 'Uploading… {pct}%',
  'media.empty': 'No files yet. Upload one to get started.',
  'media.uploadFailed': 'Upload failed',
  'media.loadFailed': 'Failed to load files',

  // api / network
  'api.unreachable': 'Cannot reach the API. Is it running on :4000?',
  'api.uploadHttp': 'Upload failed (HTTP {status})',
  'api.uploadNetwork': 'Upload failed (network or storage CORS).',
} as const;

export type MessageKey = keyof typeof en;
