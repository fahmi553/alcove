export interface Workspace {
  id: number;
  name: string;
  type: 'personal' | 'shared';
  role?: 'owner' | 'member';
  members?: WorkspaceMember[];
}

export interface WorkspaceMember {
  id: number;
  name: string;
  role: 'owner' | 'member';
}

export interface WorkspaceInvitation {
  id: number;
  workspace_name: string;
}

export interface PersonalWorkspaceResponse {
  data: Workspace;
}
