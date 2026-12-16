export interface Workspace {
  id: number;
  name: string;
  type: 'personal' | 'shared';
  role?: 'owner';
}

export interface PersonalWorkspaceResponse {
  data: Workspace;
}
