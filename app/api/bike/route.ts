import { cachedBike, handle, rateLimit } from '@/lib/server';

export async function GET(req: Request) {
  return handle(async () => {
    rateLimit(req.headers, 'light');
    return cachedBike(new URL(req.url).searchParams.get('mint') ?? '');
  });
}
