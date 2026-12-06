export interface AuthUserContext {
  id: string;
  name: string;
  email: string;
  baseCurrency: string;
}

declare global {
  namespace Express {
    interface Request {
      user?: AuthUserContext;
    }
  }
}

export {};
