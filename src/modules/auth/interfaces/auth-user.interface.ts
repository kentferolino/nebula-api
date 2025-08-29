export interface AuthUser {
  id: string;
  email: string;
  role: string;
  organizationId?: string;
  companyId?: string;
}

export interface GraphQLContext {
  req: {
    user?: AuthUser;
    headers: Record<string, string>;
    ip?: string;
    connection?: {
      remoteAddress?: string;
    };
  };
}
