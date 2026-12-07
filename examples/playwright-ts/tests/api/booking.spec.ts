import { test, expect, type APIRequestContext } from '@playwright/test';

// restful-booker publishes these practice credentials in its own docs. Override with env for a private copy.
const ADMIN = {
  username: process.env.BOOKER_USER ?? 'admin',
  password: process.env.BOOKER_PASSWORD ?? 'password123',
};

type Booking = {
  firstname: string;
  lastname: string;
  totalprice: number;
  depositpaid: boolean;
  bookingdates: { checkin: string; checkout: string };
  additionalneeds?: string;
};

const newBooking = (overrides: Partial<Booking> = {}): Booking => ({
  firstname: 'Asha',
  lastname: 'Tester',
  totalprice: 120,
  depositpaid: true,
  bookingdates: { checkin: '2027-01-10', checkout: '2027-01-12' },
  additionalneeds: 'Breakfast',
  ...overrides,
});

// A "schema-ish" check with plain expect matchers: right keys, right types, date format.
// For a real contract, validate against a JSON Schema or the OpenAPI spec (see 05-api-testing).
const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;
const bookingShape = {
  firstname: expect.any(String),
  lastname: expect.any(String),
  totalprice: expect.any(Number),
  depositpaid: expect.any(Boolean),
  bookingdates: { checkin: expect.stringMatching(ISO_DATE), checkout: expect.stringMatching(ISO_DATE) },
};

async function getToken(request: APIRequestContext): Promise<string> {
  const res = await request.post('/auth', { data: ADMIN });
  expect(res.status()).toBe(200);
  const body = await res.json();
  expect(body.token, `no token in ${JSON.stringify(body)}`).toEqual(expect.any(String));
  return body.token;
}

async function createBooking(request: APIRequestContext, data: Booking): Promise<number> {
  const res = await request.post('/booking', { data });
  expect(res.status()).toBe(200);
  const body = await res.json();
  expect(body).toEqual({ bookingid: expect.any(Number), booking: expect.objectContaining(bookingShape) });
  return body.bookingid;
}

test.describe('restful-booker', () => {
  test('POST /auth returns a token for valid credentials', { tag: '@smoke' }, async ({ request }) => {
    const token = await getToken(request);
    expect(token.length).toBeGreaterThan(0);
  });

  test('POST /auth with a wrong password returns no token', { tag: '@regression' }, async ({ request }) => {
    const res = await request.post('/auth', { data: { username: ADMIN.username, password: 'wrong' } });

    // Quirk worth knowing: this API answers 200 with a reason, not 401. Assert the body, not only the status.
    expect(res.status()).toBe(200);
    expect(await res.json()).toEqual({ reason: 'Bad credentials' });
  });

  test('create then read a booking', { tag: '@smoke' }, async ({ request }) => {
    const data = newBooking();
    const id = await createBooking(request, data);

    const res = await request.get(`/booking/${id}`);

    expect(res.status()).toBe(200);
    expect(await res.json()).toEqual(data);
  });

  test('PUT updates a booking when the token cookie is sent', { tag: '@regression' }, async ({ request }) => {
    const id = await createBooking(request, newBooking());
    const token = await getToken(request);
    const updated = newBooking({ totalprice: 200, additionalneeds: 'Late checkout' });

    const res = await request.put(`/booking/${id}`, { data: updated, headers: { Cookie: `token=${token}` } });

    expect(res.status()).toBe(200);
    expect(await res.json()).toEqual(updated);
    expect(await (await request.get(`/booking/${id}`)).json()).toMatchObject({ totalprice: 200 });
  });

  test('PUT without a token is rejected with 403', { tag: '@regression' }, async ({ request }) => {
    const id = await createBooking(request, newBooking());

    const res = await request.put(`/booking/${id}`, { data: newBooking({ totalprice: 1 }) });

    expect(res.status()).toBe(403);
    expect(await (await request.get(`/booking/${id}`)).json()).toMatchObject({ totalprice: 120 });
  });

  test('DELETE removes a booking, then GET returns 404', { tag: '@regression' }, async ({ request }) => {
    const id = await createBooking(request, newBooking());
    const token = await getToken(request);

    const del = await request.delete(`/booking/${id}`, { headers: { Cookie: `token=${token}` } });
    // Another quirk: a successful DELETE returns 201 Created here. Document it, don't "fix" the test to 200.
    expect(del.status()).toBe(201);

    const get = await request.get(`/booking/${id}`);
    expect(get.status()).toBe(404);
  });
});
