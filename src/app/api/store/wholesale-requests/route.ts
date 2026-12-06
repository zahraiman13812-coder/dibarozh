import {NextRequest} from 'next/server';
import {contentEndpoint, createWholesaleRequest} from '../../../../server/customer-content';
export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const POST = (request: NextRequest) => contentEndpoint(request, () => createWholesaleRequest(request));
