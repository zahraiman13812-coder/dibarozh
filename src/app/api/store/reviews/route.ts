import {NextRequest} from 'next/server';
import {contentEndpoint, createReview, publicReviews} from '../../../../server/customer-content';
export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const GET = (request: NextRequest) => contentEndpoint(request, () => publicReviews(request));
export const POST = (request: NextRequest) => contentEndpoint(request, () => createReview(request));
