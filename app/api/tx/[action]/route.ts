import { buildStolen, buildTransfer, fail, handle, rateLimit, readBody, submit } from '@/lib/server';

export const maxDuration = 60;

export async function POST(req: Request, { params }: { params: Promise<{ action: string }> }) {
  return handle(async () => {
    const { action } = await params;
    rateLimit(req.headers, action === 'submit' ? 'light' : 'tx');
    const body = await readBody(req);
    if (action === 'submit') return submit(body);
    if (action === 'transfer') return buildTransfer(body);
    if (action === 'stolen') return buildStolen(body);
    fail(404, 'Unknown action.');
  });
}
