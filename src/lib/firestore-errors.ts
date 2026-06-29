export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  } | null;
}

export function handleFirestoreError(error: unknown, operationType: OperationType, path: string | null): void {
  const errMsg = error instanceof Error ? error.message : String(error);
  const errCode = (error as any)?.code || "";
  const errInfo: FirestoreErrorInfo = {
    error: errMsg,
    authInfo: null, // No auth system is configured for this applet
    operationType,
    path
  };
  const stringifiedError = JSON.stringify(errInfo);
  console.error('Firestore Error: ', stringifiedError);

  const isQuota = errCode === 'resource-exhausted' || 
                  errMsg.toLowerCase().includes('quota') || 
                  errMsg.toLowerCase().includes('exhausted');
  if (isQuota) {
    localStorage.setItem("lw325_quota_exceeded", "true");
    console.warn("Targeted Firestore quota limit reached. Automatically enabled application-wide local data engine fallback.");
  }
}
