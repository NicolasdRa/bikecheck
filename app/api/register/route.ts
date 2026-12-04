import { checkAdmin, handle, rateLimit, readBody, register } from '@/lib/server';

// Vercel: two confirmed transactions can take longer than the default function limit.
export const maxDuration = 60;

export async function POST(req: Request) {
  return handle(async () => {
    rateLimit(req.headers, 'tx');
    checkAdmin(req);
    return register(await readBody(req));
  });
}
