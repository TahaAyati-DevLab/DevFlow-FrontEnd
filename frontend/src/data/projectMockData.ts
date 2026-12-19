export interface MockProjectCategory {
  id: string;
  title: string;
}

export interface MockProjectMember {
  id: string;
  name: string;
  handle: string;
  role: string;
}

/**
 * Temporary mock categories used for the initial Create Project UI structure.
 */
export const MOCK_PROJECT_CATEGORIES: readonly MockProjectCategory[] = [
  { id: 'cat-platform', title: 'Platform Engineering' },
  { id: 'cat-design', title: 'Design Systems' },
  { id: 'cat-api', title: 'API & Backend' },
  { id: 'cat-frontend', title: 'Web & Frontend' },
  { id: 'cat-infra', title: 'Infrastructure & DevOps' },
  { id: 'cat-qa', title: 'QA & Automation' },
];

/**
 * Temporary mock team members used for the initial Create Project UI structure.
 */
export const MOCK_PROJECT_MEMBERS: readonly MockProjectMember[] = [
  {
    id: 'mem-1',
    name: 'Alex Morgan',
    handle: '@alexm',
    role: 'Staff Engineer',
  },
  {
    id: 'mem-2',
    name: 'Sara Karimi',
    handle: '@sarak',
    role: 'Product Designer',
  },
  {
    id: 'mem-3',
    name: 'Daniel Chen',
    handle: '@dchen',
    role: 'Backend Engineer',
  },
  {
    id: 'mem-4',
    name: 'Mina Rezaei',
    handle: '@minar',
    role: 'Frontend Engineer',
  },
  {
    id: 'mem-5',
    name: 'Liam Carter',
    handle: '@lcarter',
    role: 'DevOps Engineer',
  },
  {
    id: 'mem-6',
    name: 'Nadia Farhadi',
    handle: '@nadiaf',
    role: 'QA Engineer',
  },
];
