import { compare } from '../lib/compare.js';

export async function GET(request) {
  const q = new URL(request.url).searchParams.get('q');
  const result = await compare(q);
  const complete = !result.error && !result.offers.some((o) => o.reason === 'error');
  return Response.json(result, {
    status: result.error ? 400 : 200,
    // The CDN answers repeats for 30 min, which is what keeps us inside the
    // free API quotas. A partial answer is not kept.
    headers: { 'cache-control': complete ? 'public, s-maxage=1800' : 'no-store' },
  });
}
