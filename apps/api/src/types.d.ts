declare global {
  namespace Express {
    interface Request {
      sandbox?: { id: string; lastSeenAt: Date; permanent: boolean }
      user?: { id: number; email: string; name: string; role: 'member' | 'admin' }
    }
  }
}
export {}
