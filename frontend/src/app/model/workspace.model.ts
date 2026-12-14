export interface Workspace {
  id: number;
  name: string;
  type: 'personal' | 'shared';
}

export interface PersonalWorkspaceResponse {
  data: Workspace;
}
