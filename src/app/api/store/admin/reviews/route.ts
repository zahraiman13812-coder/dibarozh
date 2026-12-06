import {NextRequest} from 'next/server';
import {adminReviews, contentEndpoint} from '../../../../../server/customer-content';
export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
const handle = (request: NextRequest) => contentEndpoint(request, () => adminReviews(request));
export {handle as GET, handle as POST};
