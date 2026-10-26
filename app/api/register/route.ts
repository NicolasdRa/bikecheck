import { checkAdmin, handle, rateLimit, readBody, register } from '@/lib/server';

export async function POST(req: Request) {
  return handle(async () => {
    rateLimit(req, 'tx');
    checkAdmin(req);
    return register(await readBody(req));
  });
}
