import { readLockedProductDownload } from '../../server/lib/digitalDownloads.ts';
import {
  applyPiCors,
  buildUnlockedCourseOrProductPdf,
  readJsonBody,
  resolveCatalogIntent,
  sendJson,
  signUnlockToken,
  verifyPiPaymentCompletedForDownload,
  verifyUnlockToken,
  type VercelReq,
  type VercelRes,
} from '../../server/lib/vercelPayments.ts';
import {
  buildSeedPublicSummary,
  filterAndMergeCourses,
  filterAndMergeOpportunities,
  filterAndMergeProducts,
  filterAndMergeServices,
  searchSeedCatalog,
  SEED_COURSES,
  SEED_MARKET_LISTINGS,
} from '../../src/lib/seed.ts';
import piHandler from '../pi/[...route].ts';

function resolveRouteSegments(req: VercelReq): { segments: string[]; searchParams: URLSearchParams } {
  const fullUrl = req.url || '/';
  const [rawPath, rawSearch = ''] = fullUrl.split('?');
  const searchParams = new URLSearchParams(rawSearch);

  const fromQuery = req.query?.route;
  if (Array.isArray(fromQuery) && fromQuery.length > 0) {
    return {
      segments: fromQuery.map((s) => String(s).trim()).filter(Boolean),
      searchParams,
    };
  }
  if (typeof fromQuery === 'string' && fromQuery.trim()) {
    return {
      segments: fromQuery.trim().split('/').filter(Boolean),
      searchParams,
    };
  }

  const stripped = rawPath.replace(/^\/api\/(?:app\/)?/i, '');
  return {
    segments: stripped.split('/').filter(Boolean),
    searchParams,
  };
}

function getQueryParam(req: VercelReq, searchParams: URLSearchParams, key: string): string {
  const fromQuery = req.query?.[key];
  if (typeof fromQuery === 'string') return fromQuery;
  if (Array.isArray(fromQuery) && typeof fromQuery[0] === 'string') return fromQuery[0];
  return searchParams.get(key) || '';
}

function handleDivisions(req: VercelReq, res: VercelRes, slug: string, searchParams: URLSearchParams) {
  if (slug === 'public-summary') {
    return sendJson(res, 200, buildSeedPublicSummary());
  }
  if (slug === 'courses') {
    const courses = filterAndMergeCourses([], {
      subject: getQueryParam(req, searchParams, 'subject'),
      category: getQueryParam(req, searchParams, 'category'),
      language: getQueryParam(req, searchParams, 'language'),
      q: getQueryParam(req, searchParams, 'q'),
    });
    return sendJson(res, 200, { courses });
  }
  if (slug === 'businesses') {
    return sendJson(res, 200, { businesses: [] });
  }
  if (slug === 'services') {
    const services = filterAndMergeServices([], {
      category: getQueryParam(req, searchParams, 'category'),
      q: getQueryParam(req, searchParams, 'q'),
    });
    return sendJson(res, 200, { services });
  }
  if (slug === 'opportunities') {
    const opportunities = filterAndMergeOpportunities([], {
      type: getQueryParam(req, searchParams, 'type'),
      q: getQueryParam(req, searchParams, 'q'),
    });
    return sendJson(res, 200, { opportunities });
  }
  if (slug === 'products') {
    const products = filterAndMergeProducts([], {
      type: getQueryParam(req, searchParams, 'type'),
      suite: getQueryParam(req, searchParams, 'suite'),
      category: getQueryParam(req, searchParams, 'category'),
      q: getQueryParam(req, searchParams, 'q'),
    });
    return sendJson(res, 200, { products });
  }
  if (slug === 'community') {
    return sendJson(res, 200, { posts: [], members: [] });
  }
  if (slug === 'search') {
    const q = getQueryParam(req, searchParams, 'q');
    return sendJson(res, 200, { query: q, results: searchSeedCatalog(q) });
  }

  return sendJson(res, 200, { ok: true });
}

async function handlePayments(req: VercelReq, res: VercelRes, rest: string[]) {
  const action = (rest[0] || '').toLowerCase();

  if (action === 'pi') {
    const piSub = (rest[1] || '').toLowerCase();
    req.query = { ...(req.query || {}), route: piSub };
    return piHandler(req, res);
  }

  if (action === 'create-intent') {
    if (req.method !== 'POST') {
      return sendJson(res, 405, { success: false, ok: false, error: 'Method Not Allowed' });
    }
    const body = await readJsonBody(req);
    const result = resolveCatalogIntent(body);
    if (result.ok === false) {
      return sendJson(res, result.statusCode, { success: false, ok: false, error: result.error });
    }
    if (result.freeEnrolled) {
      return sendJson(res, 200, {
        success: true,
        ok: true,
        freeEnrolled: true,
        unlocked: true,
        orderId: result.orderId,
        orderType: result.orderType,
        referenceId: result.referenceId,
        unlockToken: result.unlockToken || undefined,
        message: result.message || 'Enrolled in free course.',
      });
    }
    return sendJson(res, 201, {
      success: true,
      ok: true,
      orderId: result.orderId,
      orderType: result.orderType,
      referenceId: result.referenceId,
      quantity: result.quantity,
      planSlug: result.planSlug,
      amountPi: result.amountPi,
      subtotalPi: result.subtotalPi,
      platformFeePi: result.platformFeePi,
      memo: result.memo,
      environment: 'testnet',
      lockedUntilVerified: true,
    });
  }

  if (action === 'download') {
    if (req.method !== 'GET') {
      return sendJson(res, 405, { error: 'Method Not Allowed' });
    }
    const token = decodeURIComponent(rest[1] || '');
    const verified = verifyUnlockToken(token);
    if (!verified || (verified.itemType !== 'course' && verified.itemType !== 'product')) {
      return sendJson(res, 403, { error: 'Invalid or expired download token.' });
    }
    const asset =
      verified.itemType === 'product'
        ? readLockedProductDownload(verified.itemId)
        : buildUnlockedCourseOrProductPdf('course', verified.itemId);
    if (!asset) {
      return sendJson(res, 404, { error: 'Digital asset not found.' });
    }
    const cleanFileName = asset.fileName.replace(/["\r\n]/g, '_');
    const contentType =
      'contentType' in asset && typeof asset.contentType === 'string'
        ? asset.contentType
        : 'application/pdf';
    res.statusCode = 200;
    res.setHeader('Content-Type', contentType);
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, private');
    res.setHeader('Content-Disposition', `attachment; filename="${cleanFileName}"`);
    res.end(asset.buffer);
    return;
  }

  if (action === 'entitlements') {
    const itemType = (rest[1] || '').toLowerCase();
    const itemId = Number(rest[2] || 0);
    const subAction = (rest[3] || '').toLowerCase();

    if (!['product', 'course'].includes(itemType) || !itemId) {
      return sendJson(res, 400, { error: 'Invalid entitlement query.' });
    }

    const rawToken =
      typeof req.headers['x-ifiok-unlock-token'] === 'string'
        ? req.headers['x-ifiok-unlock-token'].trim()
        : '';
    const verified = rawToken ? verifyUnlockToken(rawToken) : null;
    const hasValidUnlock = Boolean(verified && verified.itemType === itemType && verified.itemId === itemId);

    if (subAction === 'download-token') {
      if (req.method !== 'POST') {
        return sendJson(res, 405, { error: 'Method Not Allowed' });
      }
      let fileName = 'ifiok-digital-asset.pdf';
      if (itemType === 'product') {
        const prod = SEED_MARKET_LISTINGS.find((p) => p.id === itemId);
        if (!prod) return sendJson(res, 404, { error: 'Product not found.' });
        if (!hasValidUnlock) {
          return sendJson(res, 402, { error: 'Download locked: Pi Network payment verification required.' });
        }
        fileName = `${prod.title.replace(/[^a-zA-Z0-9_-]+/g, '_')}_v${prod.version || '1.0.0'}.pdf`;
      } else {
        const course = SEED_COURSES.find((c) => c.id === itemId);
        if (!course) return sendJson(res, 404, { error: 'Course not found.' });
        const isFree = Number(course.price_pi) === 0;
        if (!hasValidUnlock && !isFree) {
          return sendJson(res, 402, { error: 'Download locked: complete Pi payment or enrolment first.' });
        }
        fileName = `${course.slug || `ifiok-course-${course.id}`}.pdf`;
      }

      const dlToken = signUnlockToken(
        {
          itemType: itemType as 'course' | 'product',
          itemId,
          paymentId: verified?.paymentId || `free-${itemType}-${itemId}`,
          txid: verified?.txid || 'verified',
        },
        300
      );
      if (!dlToken) {
        return sendJson(res, 503, { error: 'Server download signing key not configured.' });
      }
      return sendJson(res, 200, {
        token: dlToken,
        downloadUrl: `https://ifiok-en.vercel.app/api/payments/download/${encodeURIComponent(dlToken)}`,
        expiresInSeconds: 300,
        fileName,
        fileFormat: itemType === 'product' ? SEED_MARKET_LISTINGS.find((p) => p.id === itemId)?.file_format || 'PDF' : 'PDF',
      });
    }

    if (req.method !== 'GET') {
      return sendJson(res, 405, { error: 'Method Not Allowed' });
    }

    if (itemType === 'product') {
      const prod = SEED_MARKET_LISTINGS.find((p) => p.id === itemId);
      if (!prod) return sendJson(res, 404, { error: 'Digital product not found.' });
      if (!hasValidUnlock) {
        return sendJson(res, 402, {
          unlocked: false,
          error: 'Content is locked until server verifies Pi Network payment completion.',
        });
      }
      return sendJson(res, 200, {
        unlocked: true,
        unlockedAt: new Date().toISOString(),
        title: prod.title,
        content: `${prod.description}\n\nVerified IFIOK DIGITAL Package Ready for Download.\nSupport: ${prod.support_info || 'ifiok82@gmail.com'}`,
        hasFile: true,
        fileOriginalName: prod.file_original_name || `${prod.title.replace(/\s+/g, '_')}.pdf`,
        fileFormat: prod.file_format || 'PDF',
        fileSizeBytes: 0,
        version: prod.version || '1.0.0',
      });
    }

    const course = SEED_COURSES.find((c) => c.id === itemId);
    if (!course) return sendJson(res, 404, { error: 'Course not found.' });
    const isFree = Number(course.price_pi) === 0;
    if (!hasValidUnlock && !isFree) {
      return sendJson(res, 402, {
        unlocked: false,
        error: 'Content is locked until server verifies Pi Network payment completion.',
      });
    }

    let syllabus: string[] = [];
    try {
      const parsed = JSON.parse(course.syllabus_json || '[]');
      if (Array.isArray(parsed)) syllabus = parsed.map(String);
    } catch {
      syllabus = [];
    }

    return sendJson(res, 200, {
      unlocked: true,
      unlockedAt: new Date().toISOString(),
      title: course.title,
      content: `${course.description}\n\nSyllabus Modules:\n${syllabus.map((s) => `- ${s}`).join('\n')}`,
      courseFiles: [
        {
          storageKey: `${course.slug}.pdf`,
          originalName: `${course.slug}.pdf`,
          fileFormat: 'PDF',
          fileSizeBytes: 0,
        },
      ],
    });
  }

  return sendJson(res, 404, { ok: false, error: 'Payment endpoint not found.' });
}

export default async function handler(req: VercelReq, res: VercelRes) {
  applyPiCors(req, res);

  if (req.method === 'OPTIONS') {
    res.statusCode = 200;
    res.end();
    return;
  }

  const { segments, searchParams } = resolveRouteSegments(req);
  const scope = (segments[0] || '').toLowerCase();

  if (scope === 'downloads-locked') {
    return sendJson(res, 403, {
      ok: false,
      error: 'Download locked until Pi Testnet payment is verified.',
    });
  }

  if (scope === 'download') {
    if (req.method !== 'POST') {
      return sendJson(res, 405, { ok: false, error: 'Method Not Allowed' });
    }
    const body = await readJsonBody(req);
    const paymentId = typeof body.paymentId === 'string' ? body.paymentId.trim() : '';
    const txid = typeof body.txid === 'string' ? body.txid.trim() : '';
    const productId = Number(body.productId || 0);
    const itemType = body.itemType === 'course' ? 'course' : 'product';

    const verification = await verifyPiPaymentCompletedForDownload({
      paymentId,
      txid,
      productId,
      itemType,
    });
    if (verification.ok === false) {
      return sendJson(res, verification.statusCode, { ok: false, error: verification.error });
    }

    const asset =
      itemType === 'course'
        ? buildUnlockedCourseOrProductPdf('course', productId)
        : readLockedProductDownload(productId);

    if (!asset) {
      return sendJson(res, 404, { ok: false, error: 'Verified digital file not found.' });
    }

    const cleanFileName = asset.fileName.replace(/["\r\n]/g, '_');
    const contentType =
      'contentType' in asset && typeof asset.contentType === 'string'
        ? asset.contentType
        : 'application/pdf';
    res.statusCode = 200;
    res.setHeader('Content-Type', contentType);
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, private');
    res.setHeader('Content-Disposition', `attachment; filename="${cleanFileName}"`);
    res.end(asset.buffer);
    return;
  }

  if (scope === 'auth') {
    const sub = (segments[1] || '').toLowerCase();
    if (sub === 'logout') {
      return sendJson(res, 200, { ok: true, authenticated: false, user: null });
    }
    return sendJson(res, 200, { authenticated: false, user: null });
  }

  if (scope === 'divisions') {
    const slug = (segments[1] || 'public-summary').toLowerCase();
    return handleDivisions(req, res, slug, searchParams);
  }

  if (scope === 'payments') {
    return handlePayments(req, res, segments.slice(1));
  }

  if (scope === 'dashboard') {
    return sendJson(res, 200, {
      summary: buildSeedPublicSummary(),
      enrolments: [],
      orders: [],
      bookings: [],
      applications: [],
      notifications: [],
    });
  }

  if (scope === 'admin') {
    return sendJson(res, 200, {
      ok: true,
      environment: 'testnet',
      summary: buildSeedPublicSummary(),
    });
  }

  return sendJson(res, 404, { ok: false, error: `Unknown app route: /api/app/${segments.join('/')}` });
}
